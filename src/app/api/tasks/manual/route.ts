import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const { searchParams } = new URL(request.url);
    const completedParam = searchParams.get("completed");
    const limit = parseInt(searchParams.get("limit") ?? "100", 10);

    let completedFilter: { completedAt: null } | { completedAt: { not: null } } | undefined;
    if (completedParam === "true") {
      completedFilter = { completedAt: { not: null } };
    } else if (completedParam === "false") {
      completedFilter = { completedAt: null };
    }

    const tasks = await prisma.manualTask.findMany({
      where: { userId, ...completedFilter },
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return NextResponse.json(tasks);
  } catch (error) {
    console.error("ManualTask GET Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const body = await request.json() as {
      title?: string;
      description?: string;
      deadline?: string;
      priority?: "HIGH" | "MEDIUM" | "LOW";
    };

    if (!body.title || body.title.trim() === "") {
      return NextResponse.json({ error: "title is required" }, { status: 400 });
    }

    const task = await prisma.manualTask.create({
      data: {
        userId,
        title: body.title.trim(),
        description: body.description,
        deadline: body.deadline ? new Date(body.deadline) : undefined,
        priority: body.priority ?? "MEDIUM",
        source: "manual",
      },
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error("ManualTask POST Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
