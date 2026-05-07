import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUnreadEmails } from "@/services/email/fetcher";
import { fetchUpcomingEvents } from "@/services/calendar/fetcher";
import { analyzeEmail, extractProposals, extractTasksFromCalendar } from "@/services/ai/secretary";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // 1. 最新の未読メールを取得 (最大5件)
    const emails = await fetchUnreadEmails(userId, 5);

    if (emails.length === 0) {
      return NextResponse.json({ message: "No new unread emails found.", synced: 0 });
    }

    let syncedCount = 0;
    let proposalCount = 0;

    const currentDate = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });

    // 2. データベース上にまだ存在しないメールを処理
    for (const email of emails) {
      const existing = await prisma.emailItem.findUnique({
        where: { messageId: email.id },
      });

      if (!existing) {
        // AIで要約と優先度を解析
        const analysis = await analyzeEmail(email.subject, email.sender, email.body);

        // メールをデータベースに保存
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const emailItem = await (prisma.emailItem.create as any)({
          data: {
            userId,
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
        syncedCount++;

        // HIGH・MEDIUM優先度のメールのみ提案抽出を実行（LOW は不要）
        if (analysis.priority !== "LOW") {
          const proposals = await extractProposals(
            email.subject,
            email.sender,
            email.body,
            currentDate
          );

          // カレンダー登録提案
          if (proposals.hasCalendarEvent && proposals.calendarEvent) {
            const { title, startTime, endTime, attendees, description } = proposals.calendarEvent;

            // CalendarDraft を保存
            const calendarDraft = await prisma.calendarDraft.create({
              data: {
                userId,
                title,
                startTime: new Date(startTime),
                endTime: new Date(endTime),
                attendees,
                description,
                sourceEmailId: emailItem.id,
                status: "DRAFT",
              },
            });

            // ActionProposal を保存
            await prisma.actionProposal.create({
              data: {
                userId,
                type: "REGISTER_CALENDAR",
                status: "PENDING",
                sourceEmailId: emailItem.id,
                data: {
                  title,
                  startTime,
                  endTime,
                  attendees,
                  description,
                  calendarDraftId: calendarDraft.id,
                  emailSubject: email.subject,
                  emailSender: email.sender,
                },
              },
            });
            proposalCount++;
          }

          // 返信提案
          if (proposals.hasReplyNeeded && proposals.replyDraft) {
            const { subject, to, replyBody } = proposals.replyDraft;

            await prisma.actionProposal.create({
              data: {
                userId,
                type: "EMAIL_REPLY",
                status: "PENDING",
                sourceEmailId: emailItem.id,
                data: {
                  subject,
                  to,
                  replyBody,
                  emailSubject: email.subject,
                  emailSender: email.sender,
                },
              },
            });
            proposalCount++;
          }
        }
      }
    }

    // 3. カレンダーから予定とタスクを抽出して追加
    let calendarTaskCount = 0;
    try {
      const events = await fetchUpcomingEvents(userId, 15);
      if (events.length > 0) {
        const taskProposals = await extractTasksFromCalendar(events);
        for (const task of taskProposals) {
          // 重複チェック
          const existingTaskChunk = await prisma.taskItem.findFirst({
            where: { userId, title: task.title, status: "TODO" }
          });
          if (!existingTaskChunk) {
            await prisma.taskItem.create({
              data: {
                userId,
                title: task.title,
                extractedReason: task.extractedReason,
                deadline: (() => {
                  if (!task.deadline) return null;
                  const d = new Date(task.deadline);
                  return isNaN(d.getTime()) ? null : d;
                })(),
                priority: "MEDIUM",
                status: "TODO",
              },
            });
            calendarTaskCount++;
          }
        }
      }
    } catch (calErr) {
      console.error("Calendar Sync Error in background:", calErr);
    }

    // 4. 処理結果を ActionLog に記録
    if (syncedCount > 0 || calendarTaskCount > 0) {
      await prisma.actionLog.create({
        data: {
          userId,
          action: "データの同期と抽出",
          description: `Gmail から ${syncedCount} 件を同期（提案${proposalCount}件）。カレンダーから ${calendarTaskCount} 件のタスクを抽出。`,
        },
      });
    }

    return NextResponse.json({
      message: "Sync completed.",
      synced: syncedCount,
      proposals: proposalCount,
      calendarTasks: calendarTaskCount,
    }, { status: 200 });

  } catch (error) {
    console.error("Sync API Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to sync emails";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
