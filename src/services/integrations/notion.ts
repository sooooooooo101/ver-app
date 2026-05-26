import { Client } from "@notionhq/client";
import type { PageObjectResponse } from "@notionhq/client/build/src/api-endpoints/common";

export interface NotionTask {
  id: string;
  title: string;
  deadline: string | null;
  createdAt: string;
  status: "TODO" | "DONE";
  priority: "HIGH" | "MEDIUM" | "LOW";
}

function normalizeStatus(status: string | undefined): "TODO" | "DONE" {
  if (!status) return "TODO";
  const s = status.toLowerCase();
  if (s === "done" || s === "完了" || s === "completed") return "DONE";
  return "TODO";
}

function normalizePriority(priority: string | undefined): "HIGH" | "MEDIUM" | "LOW" {
  if (!priority) return "MEDIUM";
  const p = priority.toLowerCase();
  if (p === "high" || p === "高") return "HIGH";
  if (p === "low" || p === "低") return "LOW";
  return "MEDIUM";
}

export async function fetchNotionTasks(): Promise<NotionTask[]> {
  const apiKey = process.env.NOTION_API_KEY;
  const dataSourceId = process.env.NOTION_TASKS_DATA_SOURCE_ID;

  if (!apiKey || !dataSourceId) return [];

  try {
    const notion = new Client({ auth: apiKey });
    const response = await notion.dataSources.query({ data_source_id: dataSourceId });

    return response.results
      .filter((item): item is PageObjectResponse => item.object === "page" && "properties" in item && "created_time" in item)
      .map((page) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const props = page.properties as Record<string, any>;

        const titleProp = Object.values(props).find(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (p: any) => p.type === "title"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ) as any;
        const title: string = titleProp?.title?.[0]?.plain_text ?? "Untitled";

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const statusProp = (props["Status"] ?? props["ステータス"]) as any;
        const rawStatus: string | undefined =
          statusProp?.type === "status"
            ? statusProp.status?.name
            : statusProp?.type === "select"
            ? statusProp.select?.name
            : undefined;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const priorityProp = (props["Priority"] ?? props["優先度"]) as any;
        const rawPriority: string | undefined =
          priorityProp?.type === "select" ? priorityProp.select?.name : undefined;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const deadlineProp = (props["Deadline"] ?? props["期限"] ?? props["Due"]) as any;
        const deadline: string | null =
          deadlineProp?.type === "date" ? (deadlineProp.date?.start ?? null) : null;

        return {
          id: page.id,
          title,
          deadline,
          createdAt: page.created_time,
          status: normalizeStatus(rawStatus),
          priority: normalizePriority(rawPriority),
        };
      });
  } catch (e) {
    console.error("Notion fetch error:", e);
    return [];
  }
}
