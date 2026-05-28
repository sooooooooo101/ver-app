import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { fetchAllTasks } from "@/agents/secretary";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const tasks = await fetchAllTasks(session.user.id);
    return NextResponse.json(tasks);
  } catch (error) {
    console.error("Secretary tasks GET error:", error);
    return NextResponse.json([], { status: 200 });
  }
}
