import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchUnreadEmails } from "@/services/email/fetcher";
import { analyzeEmail, extractProposals } from "@/services/ai/secretary";
import { saveMemory } from "@/services/ai/memory";
import { getGoogleClient } from "@/lib/google-api";
import webpush from "web-push";

// Vercel Cron は GET リクエストで呼び出す
export async function GET(request: Request) {
  // Vercel Cron Secret による認証
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // VAPID 設定
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
      `mailto:${process.env.VAPID_MAILTO ?? "admin@ver.app"}`,
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
  }

  // Google アカウントを持つ全ユーザーを取得
  const users = await prisma.user.findMany({
    where: { accounts: { some: { provider: "google" } } },
    include: { pushSubscriptions: true },
  });

  const results: Record<string, unknown> = {};

  for (const user of users) {
    try {
      const emails = await fetchUnreadEmails(user.id, 5);
      let syncedCount = 0;
      let proposalCount = 0;
      let autoRegistered = 0;
      const newProposalSummaries: string[] = [];

      const currentDate = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });

      const emailResults = await Promise.all(emails.map(async (email) => {
        const existing = await prisma.emailItem.findUnique({
          where: { messageId: email.id },
        });

        if (existing) return { synced: 0, proposals: 0, autoRegistered: 0, summaries: [] as string[] };

        const analysis = await analyzeEmail(email.subject, email.sender, email.body);

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const emailItem = await (prisma.emailItem.create as any)({
          data: {
            userId: user.id,
            messageId: email.id,
            subject: email.subject,
            sender: email.sender,
            snippet: email.snippet,
            body: email.body,
            summary: analysis.summary,
            priority: analysis.priority,
            priorityReason: analysis.priorityReason,
            status: "UNREAD",
          },
        });

        let localProposalCount = 0;
        let localAutoRegistered = 0;
        const localSummaries: string[] = [];

        // ベクトル保存（件名 + 要約）
        try {
          const memoryContent = `件名: ${email.subject}\n要約: ${analysis.summary ?? email.snippet ?? ""}`;
          await saveMemory(user.id, memoryContent, { type: "email", sender: email.sender });
        } catch (memErr) {
          console.error(`Memory save error (user: ${user.id}, email: ${email.id}):`, memErr);
        }

        if (analysis.priority === "LOW") return { synced: 1, proposals: 0, autoRegistered: 0, summaries: [] };

        const proposals = await extractProposals(
          email.subject,
          email.sender,
          email.body,
          currentDate
        );

        // タスク提案の保存
        if (proposals.hasTasks && proposals.tasks.length > 0) {
          for (const task of proposals.tasks) {
            // 重複防止: 同じメール・同じタイトルのタスクがすでに存在する場合はスキップ
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const existingTask = await (prisma.taskItem.findFirst as any)({
              where: { userId: user.id, title: task.title, sourceEmailId: emailItem.id },
            });
            if (existingTask) continue;

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await (prisma.taskItem.create as any)({
              data: {
                userId: user.id,
                title: task.title,
                deadline: task.deadline ? new Date(task.deadline) : null,
                priority: analysis.priority,
                extractedReason: task.extractedReason,
                sourceEmailId: emailItem.id,
                status: "TODO",
              },
            });
            localSummaries.push(`✅ タスク: ${task.title}`);
          }
          localProposalCount += proposals.tasks.length;
        }

        // カレンダー提案
        if (proposals.hasCalendarEvent && proposals.calendarEvent) {
          const { title, startTime, endTime, attendees, description } = proposals.calendarEvent;

          if (user.autoCalendarEnabled) {
            // 自動登録モード: Google Calendar に直接登録
            try {
              const { calendar } = await getGoogleClient(user.id);
              await calendar.events.insert({
                calendarId: "primary",
                requestBody: {
                  summary: title,
                  description,
                  start: { dateTime: startTime, timeZone: "Asia/Tokyo" },
                  end: { dateTime: endTime, timeZone: "Asia/Tokyo" },
                  attendees: attendees
                    ? attendees.split(",").map((a: string) => ({ email: a.trim() }))
                    : [],
                },
              });

              await prisma.calendarDraft.create({
                data: {
                  userId: user.id,
                  title,
                  startTime: new Date(startTime),
                  endTime: new Date(endTime),
                  attendees,
                  description,
                  sourceEmailId: emailItem.id,
                  status: "REGISTERED",
                },
              });

              localAutoRegistered++;
              localSummaries.push(`📅 自動登録: ${title}`);
            } catch (calendarError) {
              console.error(`Auto calendar error (user: ${user.id}):`, calendarError);
              // フォールバック: 提案として保存
              const calendarDraft = await prisma.calendarDraft.create({
                data: {
                  userId: user.id, title,
                  startTime: new Date(startTime), endTime: new Date(endTime),
                  attendees, description, sourceEmailId: emailItem.id, status: "DRAFT",
                },
              });
              await prisma.actionProposal.create({
                data: {
                  userId: user.id, type: "REGISTER_CALENDAR", status: "PENDING",
                  sourceEmailId: emailItem.id,
                  data: { title, startTime, endTime, attendees, description, calendarDraftId: calendarDraft.id, emailSubject: email.subject, emailSender: email.sender },
                },
              });
              localProposalCount++;
              localSummaries.push(`📅 提案: ${title}`);
            }
          } else {
            // 通常モード: 提案として保存
            const calendarDraft = await prisma.calendarDraft.create({
              data: {
                userId: user.id, title,
                startTime: new Date(startTime), endTime: new Date(endTime),
                attendees, description, sourceEmailId: emailItem.id, status: "DRAFT",
              },
            });
            await prisma.actionProposal.create({
              data: {
                userId: user.id, type: "REGISTER_CALENDAR", status: "PENDING",
                sourceEmailId: emailItem.id,
                data: { title, startTime, endTime, attendees, description, calendarDraftId: calendarDraft.id, emailSubject: email.subject, emailSender: email.sender },
              },
            });
            localProposalCount++;
            localSummaries.push(`📅 提案: ${title}`);
          }
        }

        // 返信提案
        if (proposals.hasReplyNeeded && proposals.replyDraft) {
          const { subject, to, replyBody } = proposals.replyDraft;
          await prisma.actionProposal.create({
            data: {
              userId: user.id, type: "EMAIL_REPLY", status: "PENDING",
              sourceEmailId: emailItem.id,
              data: { subject, to, replyBody, emailSubject: email.subject, emailSender: email.sender },
            },
          });
          localProposalCount++;
          localSummaries.push(`✉️ 返信提案: ${email.subject}`);
        }

        return { synced: 1, proposals: localProposalCount, autoRegistered: localAutoRegistered, summaries: localSummaries };
      }));

      for (const r of emailResults) {
        syncedCount += r.synced;
        proposalCount += r.proposals;
        autoRegistered += r.autoRegistered;
        newProposalSummaries.push(...r.summaries);
      }

      // アクションログ
      if (syncedCount > 0) {
        await prisma.actionLog.create({
          data: {
            userId: user.id,
            action: "自動同期",
            description: `自動同期完了: ${syncedCount}件のメールを処理。提案${proposalCount}件${autoRegistered > 0 ? `、自動カレンダー登録${autoRegistered}件` : ""}。`,
          },
        });
      }

      // プッシュ通知
      if (user.pushEnabled && newProposalSummaries.length > 0 && user.pushSubscriptions.length > 0) {
        const payload = JSON.stringify({
          title: "VER COO: 新しい通知",
          body: newProposalSummaries.slice(0, 3).join("\n"),
          url: "/",
        });

        for (const sub of user.pushSubscriptions) {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: sub.keys as { p256dh: string; auth: string },
              },
              payload
            );
          } catch (pushError: unknown) {
            // 410 = 購読期限切れ → 削除
            if ((pushError as { statusCode?: number })?.statusCode === 410) {
              await prisma.pushSubscription.delete({ where: { id: sub.id } });
            }
          }
        }
      }

      results[user.id] = { synced: syncedCount, proposals: proposalCount, autoRegistered };
    } catch (userError) {
      console.error(`Cron sync error (user: ${user.id}):`, userError);
      results[user.id] = { error: String(userError) };
    }
  }

  return NextResponse.json({ ok: true, processedUsers: users.length, results });
}
