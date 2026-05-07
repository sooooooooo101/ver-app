import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getGoogleClient } from "@/lib/google-api";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await request.json();
    const { proposalId, action } = body as { proposalId: string; action: "approve" | "reject" };

    if (!proposalId || !action) {
      return NextResponse.json({ error: "proposalId and action are required" }, { status: 400 });
    }

    // 提案を取得（本人のものか確認）
    const proposal = await prisma.actionProposal.findFirst({
      where: { id: proposalId, userId },
    });

    if (!proposal) {
      return NextResponse.json({ error: "Proposal not found" }, { status: 404 });
    }

    if (proposal.status !== "PENDING") {
      return NextResponse.json({ error: "Proposal is already processed" }, { status: 409 });
    }

    if (action === "reject") {
      await prisma.actionProposal.update({
        where: { id: proposalId },
        data: { status: "REJECTED" },
      });

      await prisma.actionLog.create({
        data: {
          userId,
          action: "提案を却下",
          description: `提案 (${proposal.type}) を却下しました。`,
        },
      });

      return NextResponse.json({ message: "Proposal rejected." }, { status: 200 });
    }

    // 承認処理
    await prisma.actionProposal.update({
      where: { id: proposalId },
      data: { status: "APPROVED" },
    });

    // タイプ別の後処理
    if (proposal.type === "REGISTER_CALENDAR") {
      const data = proposal.data as {
        title: string;
        startTime: string;
        endTime: string;
        attendees: string;
        description: string;
        calendarDraftId?: string;
        emailSubject?: string;
        emailSender?: string;
      };

      let calendarEventId: string | undefined;
      let logDescription = `カレンダー予定「${data.title}」の登録が承認されました。`;

      try {
        const { calendar } = await getGoogleClient(userId);
        const event = await calendar.events.insert({
          calendarId: "primary",
          requestBody: {
            summary: data.title,
            description: data.description,
            start: {
              dateTime: data.startTime,
              timeZone: "Asia/Tokyo",
            },
            end: {
              dateTime: data.endTime,
              timeZone: "Asia/Tokyo",
            },
            attendees: data.attendees
              ? data.attendees.split(",").map((a) => ({ email: a.trim() }))
              : [],
          },
        });

        calendarEventId = event.data.id ?? undefined;
        logDescription = `Google Calendar に予定「${data.title}」を登録しました。(ID: ${calendarEventId})`;

        // CalendarDraft のステータスを REGISTERED に更新
        if (data.calendarDraftId) {
          await prisma.calendarDraft.update({
            where: { id: data.calendarDraftId },
            data: { status: "REGISTERED" },
          });
        }
      } catch (calendarError) {
        console.error("Google Calendar API Error:", calendarError);
        // Calendar API が失敗してもフォールバックとして DB 更新だけ行う
        if (data.calendarDraftId) {
          await prisma.calendarDraft.update({
            where: { id: data.calendarDraftId },
            data: { status: "APPROVED" },
          });
        }
        logDescription = `カレンダー予定「${data.title}」の登録を試みましたが、Google Calendar API エラーが発生しました。DB のみ更新しました。`;
      }

      await prisma.actionLog.create({
        data: {
          userId,
          action: "カレンダー登録",
          description: logDescription,
        },
      });
    } else if (proposal.type === "EMAIL_REPLY") {
      const data = proposal.data as {
        subject: string;
        to: string;
        replyBody: string;
        emailSubject?: string;
        emailSender?: string;
      };

      await prisma.actionLog.create({
        data: {
          userId,
          action: "返信ドラフト承認",
          description: `「${data.emailSubject ?? data.subject}」への返信ドラフトが承認されました。`,
        },
      });
    } else if (proposal.type === "CREATE_TASK") {
      const data = proposal.data as {
        title: string;
        extractedReason?: string;
        deadline?: string | null;
        priority?: string;
        emailSubject?: string;
        emailSender?: string;
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (prisma.taskItem.create as any)({
        data: {
          userId,
          title: data.title,
          deadline: data.deadline ? new Date(data.deadline) : null,
          priority: (["HIGH", "MEDIUM", "LOW"].includes(data.priority ?? "") ? data.priority : "MEDIUM") as "HIGH" | "MEDIUM" | "LOW",
          extractedReason: data.extractedReason ?? null,
          sourceEmailId: proposal.sourceEmailId ?? null,
          status: "TODO",
        },
      });

      await prisma.actionLog.create({
        data: {
          userId,
          action: "タスク作成",
          description: `タスク「${data.title}」が作成されました。`,
        },
      });
    } else {
      await prisma.actionLog.create({
        data: {
          userId,
          action: "提案を承認",
          description: `提案 (${proposal.type}) が承認されました。`,
        },
      });
    }

    return NextResponse.json({ message: "Proposal approved.", proposalId }, { status: 200 });

  } catch (error) {
    console.error("Actions API Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Failed to process action";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
