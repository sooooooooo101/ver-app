import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const { taskId } = await request.json() as { taskId: string };
    if (!taskId) {
      return NextResponse.json({ error: "taskId is required" }, { status: 400 });
    }

    // 本人のタスクか確認してから更新
    const task = await prisma.taskItem.findFirst({ where: { id: taskId, userId } });
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    const newStatus = task.status === "DONE" ? "TODO" : "DONE";
    await prisma.taskItem.update({
      where: { id: taskId },
      data: { status: newStatus },
    });

    return NextResponse.json({ message: "Task updated.", status: newStatus }, { status: 200 });
  } catch (error) {
    console.error("Tasks API Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const { taskId } = await request.json() as { taskId: string };
    if (!taskId) {
      return NextResponse.json({ error: "taskId is required" }, { status: 400 });
    }

    const task = await prisma.taskItem.findFirst({ where: { id: taskId, userId } });
    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    await prisma.taskItem.delete({ where: { id: taskId } });

    return NextResponse.json({ message: "Task deleted." }, { status: 200 });
  } catch (error) {
    console.error("Tasks DELETE Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
