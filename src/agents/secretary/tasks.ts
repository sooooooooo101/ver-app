import { prisma } from "@/lib/prisma";
import { fetchNotionTasks } from "@/services/integrations/notion";
import type { UnifiedTask } from "@/agents/shared/types";

export async function fetchAllTasks(userId: string): Promise<UnifiedTask[]> {
  const [gmailResult, manualResult, notionResult] = await Promise.allSettled([
    prisma.taskItem.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.manualTask.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    }),
    fetchNotionTasks(),
  ]);

  const tasks: UnifiedTask[] = [];

  if (gmailResult.status === "fulfilled") {
    for (const t of gmailResult.value) {
      tasks.push({
        id: `gmail-${t.id}`,
        source: "gmail",
        title: t.title,
        description: null,
        deadline: t.deadline ?? null,
        priority: t.priority,
        isCompleted: t.status === "DONE",
        createdAt: t.createdAt,
        externalUrl: null,
        metadata: {
          extractedReason: t.extractedReason ?? null,
          status: t.status,
          sourceEmailId: t.sourceEmailId ?? null,
        },
      });
    }
  } else {
    console.error("Secretary: Gmail tasks fetch error:", gmailResult.reason);
  }

  if (manualResult.status === "fulfilled") {
    for (const t of manualResult.value) {
      tasks.push({
        id: `manual-${t.id}`,
        source: "manual",
        title: t.title,
        description: t.description ?? null,
        deadline: t.deadline ?? null,
        priority: t.priority,
        isCompleted: t.completedAt !== null,
        createdAt: t.createdAt,
        externalUrl: null,
        metadata: {
          completedAt: t.completedAt?.toISOString() ?? null,
          source: t.source,
        },
      });
    }
  } else {
    console.error("Secretary: Manual tasks fetch error:", manualResult.reason);
  }

  if (notionResult.status === "fulfilled") {
    for (const t of notionResult.value) {
      tasks.push({
        id: `notion-${t.id}`,
        source: "notion",
        title: t.title,
        description: null,
        deadline: t.deadline ? new Date(t.deadline) : null,
        priority: t.priority,
        isCompleted: t.status === "DONE",
        createdAt: new Date(t.createdAt),
        externalUrl: null,
        metadata: {
          status: t.status,
        },
      });
    }
  } else {
    console.error("Secretary: Notion tasks fetch error:", notionResult.reason);
  }

  return tasks.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}
