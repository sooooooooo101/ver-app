import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { fetchNotionTasks } from "@/services/integrations/notion";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tasks = await fetchNotionTasks();
  return NextResponse.json(tasks);
}
