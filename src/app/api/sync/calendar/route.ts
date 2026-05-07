import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUpcomingEvents } from "@/services/calendar/fetcher";
import { extractTasksFromCalendar } from "@/services/ai/secretary";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // 1. 直近1週間の予定を取得（最大15件）
    const events = await fetchUpcomingEvents(userId, 15);

    if (events.length === 0) {
      return NextResponse.json({
        message: "直近1週間の予定はありませんでした。",
        events: 0,
        tasks: 0,
      });
    }

    // 2. AIで予定からタスクを抽出
    const taskProposals = await extractTasksFromCalendar(events);
    let taskCount = 0;

    // 3. 抽出したタスクをDBに登録
    for (const task of taskProposals) {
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
      taskCount++;
    }

    // 4. 処理結果を ActionLog に記録
    if (taskCount > 0) {
      await prisma.actionLog.create({
        data: {
          userId,
          action: "カレンダー同期",
          description: `Google カレンダーの ${events.length} 件の予定から ${taskCount} 件のタスクを抽出・登録しました。`,
        },
      });
    }

    return NextResponse.json(
      {
        message: `${events.length}件の予定から${taskCount}件のタスクを抽出・登録しました。`,
        events: events.length,
        tasks: taskCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Calendar Sync API Error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to sync calendar";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
