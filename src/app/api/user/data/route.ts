import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // トランザクションでユーザーデータを全て削除
    const [
      deletedEmails,
      deletedCalendarDrafts,
      deletedTasks,
      deletedMemories,
      deletedProposals,
      deletedLogs,
      deletedPushSubs,
      deletionLog
    ] = await prisma.$transaction([
      prisma.emailItem.deleteMany({ where: { userId } }),
      prisma.calendarDraft.deleteMany({ where: { userId } }),
      prisma.taskItem.deleteMany({ where: { userId } }),
      prisma.memory.deleteMany({ where: { userId } }),
      prisma.actionProposal.deleteMany({ where: { userId } }),
      prisma.actionLog.deleteMany({ where: { userId } }),
      prisma.pushSubscription.deleteMany({ where: { userId } }),
      // 最後にログを記録
      prisma.deletionLog.create({
        data: {
          userId,
          type: "DATA_ONLY",
          details: { message: "All user data deleted except User account" },
        },
      }),
    ]);

    const result = {
      emails: deletedEmails.count,
      calendarDrafts: deletedCalendarDrafts.count,
      tasks: deletedTasks.count,
      memories: deletedMemories.count,
      proposals: deletedProposals.count,
      logs: deletedLogs.count,
      pushSubscriptions: deletedPushSubs.count,
    };

    return NextResponse.json({ message: "Data successfully deleted", result }, { status: 200 });

  } catch (error) {
    console.error("Data Deletion Error:", error);
    return NextResponse.json({ error: "Failed to delete data" }, { status: 500 });
  }
}
