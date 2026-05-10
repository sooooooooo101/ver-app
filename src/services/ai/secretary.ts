import { z } from "zod";
import type { CalendarEvent } from "@/services/calendar/fetcher";

export interface EmailAnalysisResult {
  summary: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  priorityReason: string;
}

export interface CalendarProposal {
  title: string;
  startTime: string; // ISO 8601
  endTime: string;   // ISO 8601
  attendees: string;
  description: string;
}

export interface ReplyProposal {
  subject: string;
  to: string;
  replyBody: string;
}

export interface TaskProposal {
  title: string;
  extractedReason: string;
  deadline: string | null;
}

export interface ExtractedProposals {
  hasCalendarEvent: boolean;
  calendarEvent: CalendarProposal | null;
  hasReplyNeeded: boolean;
  replyDraft: ReplyProposal | null;
  hasTasks: boolean;
  tasks: TaskProposal[];
}

async function callOpenRouterJSON(prompt: string): Promise<string> {
  const enforceZDR = process.env.OPENROUTER_ENFORCE_ZDR !== 'false';
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
      "HTTP-Referer": "https://ver-eight-plum.vercel.app",
      "X-Title": "ver",
    },
    body: JSON.stringify({
      model: (process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free").trim(),
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      provider: enforceZDR ? { zdr: true } : undefined,
    }),
  });

  if (response.status === 429) {
    throw new Error("本日のAI処理上限に達しました。明日以降に再度お試しください。");
  }

  if (!response.ok) {
    const errText = await response.text();
    if (errText.includes("No allowed providers") || errText.includes("ZDR") || errText.includes("data policy") || errText.includes("guardrail") || response.status === 404 || response.status === 502) {
      throw new Error("ZDR_UNAVAILABLE");
    }
    throw new Error(`OpenRouter API error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "{}";
}

const analysisSchema = z.object({
  summary: z.string(),
  priority: z.enum(["HIGH", "MEDIUM", "LOW"]),
  priorityReason: z.string(),
});

const proposalSchema = z.object({
  hasCalendarEvent: z.boolean(),
  calendarEvent: z.object({
    title: z.string(),
    startTime: z.string(),
    endTime: z.string(),
    attendees: z.string(),
    description: z.string(),
  }).nullable(),
  hasReplyNeeded: z.boolean(),
  replyDraft: z.object({
    subject: z.string(),
    to: z.string(),
    replyBody: z.string(),
  }).nullable(),
  hasTasks: z.boolean(),
  tasks: z.array(z.object({
    title: z.string(),
    extractedReason: z.string(),
    deadline: z.string().nullable(),
  })),
});

export async function extractTasksFromCalendar(
  events: CalendarEvent[]
): Promise<TaskProposal[]> {
  if (events.length === 0) return [];

  const eventsText = events
    .map(
      (e, i) =>
        `${i + 1}. タイトル: ${e.title}\n   日時: ${e.isAllDay ? new Date(e.startTime).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" }) + " (終日)" : new Date(e.startTime).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" }) + " 〜 " + new Date(e.endTime).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" })}\n   説明: ${e.description ?? "なし"}\n   参加者: ${e.attendees.length > 0 ? e.attendees.join(", ") : "なし"}${e.location ? `\n   場所: ${e.location}` : ""}`
    )
    .join("\n\n");

  const prompt = `
※極めて重要※ あなたはJSONのみを出力するAPIです。JSONブロック以外の文字列、言い訳、挨拶文、説明文、コードブロックマーカー（\`\`\`）は一切含めてはいけません。出力の最初の文字は必ず "[" でなければなりません。

あなたはビジネスの予定を分析するAI秘書です。以下のカレンダー予定を読み、各予定に対して必要な事前準備タスクや関連タスクを抽出してください。

[分析する予定一覧]
${eventsText}

[タスク抽出ルール]
- 会議・打ち合わせ: 「事前資料の準備」「アジェンダの確認」「参加者への連絡」などのタスクを抽出
- 移動を伴う予定: 「交通経路の確認」「時刻表の確認」などのタスクを抽出
- 締め切り・期限のある予定: 必要な準備タスクを抽出
- 終日予定: 当日の準備や必要なアクションを抽出
- タスクが不要な予定（単純なリマインダー等）はスキップしてよい
- extractedReasonには「どの予定のどの内容からこのタスクを抽出したか」の簡潔な理由を日本語で記述すること

各タスクのdeadlineは、当該予定の開始時刻より前の適切なタイミング（例: 前日17:00など）をISO 8601形式で記載。不明な場合はnull。

必ず以下のJSON配列形式のみで返してください（他のテキストは一切不要）:
[{"title": "...", "extractedReason": "...", "deadline": "..."|null}]
`;

  let raw = "";
  try {
    raw = await callOpenRouterJSON(prompt);
    const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
    const jsonString = cleaned.match(/\[[\s\S]*\]/)?.[0];
    if (!jsonString) {
      console.error("AI Calendar Task Extraction: No JSON array found. Raw:", raw);
      return [];
    }
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => typeof t.title === "string" && t.title.trim() !== "")
      .map((t) => ({
        title: String(t.title),
        extractedReason: typeof t.extractedReason === "string" ? t.extractedReason : "",
        deadline: typeof t.deadline === "string" ? t.deadline : null,
      }));
  } catch (error) {
    console.error("AI Calendar Task Extraction Error:", error);
    console.error("AI Calendar Task Extraction Raw Output:", raw);
    return [];
  }
}

export async function analyzeEmail(subject: string, sender: string, body: string): Promise<EmailAnalysisResult> {
  const prompt = `
※極めて重要※ あなたはJSONのみを出力するAPIです。自動通知、領収書、メルマガ、注文確認など、どのような種類のメールであっても、絶対に指定したJSON形式のみを返してください。JSONブロック以外の文字列、言い訳、挨拶文、説明文、コードブロックマーカー（\`\`\`）は一切含めてはいけません。出力の最初の文字は必ず "{" でなければなりません。

以下のメールの内容を分析し、JSON形式で情報を抽出してください。

[要件]
1. 3行以下の簡潔な要約を生成すること。出力は必ず自然な【日本語】としてください。英語での回答は禁止です。
2. 緊急度を、内容・送信者・期日・アクションの有無等を考慮して "HIGH", "MEDIUM", "LOW" のいずれかで判定すること。
   - HIGH: いますぐ対応が必要、重要な顧客/パートナーからのクレームや期限の迫ったタスク。
   - MEDIUM: 通常の数日以内の対応で良い連絡や案内。
   - LOW: セールス、メルマガ、通知、自動通知、領収書、注文確認など、すぐ読まなくても良い情報。
3. priorityReasonには、その優先度に決定した簡潔な理由を1〜2文の日本語で記述すること。

[送信元]
${sender}

[件名]
${subject}

[本文]
${body}

必ず以下のJSON形式のみで返してください（他のテキストは一切不要）:
{"summary": "...", "priority": "HIGH"|"MEDIUM"|"LOW", "priorityReason": "..."}
`;

  let raw = "";
  try {
    raw = await callOpenRouterJSON(prompt);
    const cleaned = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
    const jsonString = cleaned.match(/\{[\s\S]*\}/)?.[0];
    if (!jsonString) {
      console.error("AI Analysis: No JSON found in output. Raw:", raw);
      return { summary: "要約の生成に失敗しました。", priority: "LOW", priorityReason: "解析エラーのため判定不能。" };
    }
    const parsed = JSON.parse(jsonString);
    const safeData = {
      summary: typeof parsed.summary === "string" && parsed.summary.trim() !== "" ? parsed.summary : "要約を取得できませんでした。",
      priority: (["HIGH", "MEDIUM", "LOW"].includes(parsed.priority) ? parsed.priority : "LOW") as "HIGH" | "MEDIUM" | "LOW",
      priorityReason: typeof parsed.priorityReason === "string" && parsed.priorityReason.trim() !== "" ? parsed.priorityReason : "理由を取得できませんでした。",
    };
    return analysisSchema.parse(safeData);
  } catch (error) {
    console.error("AI Analysis Error:", error);
    console.error("AI Analysis Raw Output:", raw);
    return {
      summary: "要約の生成に失敗しました。",
      priority: "LOW",
      priorityReason: "解析エラーのため判定不能。",
    };
  }
}

export async function extractProposals(
  subject: string,
  sender: string,
  body: string,
  currentDate: string
): Promise<ExtractedProposals> {
  const fallback: ExtractedProposals = {
    hasCalendarEvent: false,
    calendarEvent: null,
    hasReplyNeeded: false,
    replyDraft: null,
    hasTasks: false,
    tasks: [],
  };

  const prompt = `
※極めて重要※ あなたはJSONのみを出力するAPIです。自動通知、領収書、メルマガ、注文確認など、どのような種類のメールであっても、絶対に指定したJSON形式のみを返してください。JSONブロック以外の文字列、言い訳、挨拶文、説明文、コードブロックマーカー（\`\`\`）は一切含めてはいけません。出力の最初の文字は必ず "{" でなければなりません。

あなたはビジネスメールを分析するAI秘書です。以下のメールを読み、必要なアクションを抽出してください。

[現在日時]
${currentDate}

[送信元]
${sender}

[件名]
${subject}

[本文]
${body}

[タスク]
1. このメールに会議・打ち合わせ・通話などの日時の打診や日程調整の依頼がある場合、hasCalendarEventをtrueにし、calendarEventに詳細を日本語で記入してください。
   - startTimeとendTimeはISO 8601形式（例: 2026-04-03T10:00:00+09:00）で指定してください。
   - 日時が不明な場合はnullを返してください。
2. このメールが返信を必要とする重要なビジネスメール（顧客・パートナー・重要な依頼等）の場合、hasReplyNeededをtrueにし、replyDraftに丁寧なトーンの返信案を日本語で作成してください。
   - セールス、メルマガ、自動通知、領収書、注文確認には返信不要（hasReplyNeeded: false、replyDraft: null）。
3. このメールから具体的なタスク（〇〇を確認する、〇〇に連絡する等）が抽出できる場合、hasTasks をtrueにし、tasksに各タスクの情報を記入してください。
   - extractedReasonには「このメールのどの部分からタスクを抽出したか」の簡潔な理由を日本語で記述すること。
   - deadlineはISO 8601形式（例: 2026-04-10T17:00:00+09:00）、不明な場合はnull。
   - セールス、メルマガ、自動通知、領収書にはタスク抽出不要（hasTasks: false、tasks: []）。

必ず以下のJSON形式のみで返してください（他のテキストは一切不要）:
{"hasCalendarEvent": true|false, "calendarEvent": {"title": "...", "startTime": "...", "endTime": "...", "attendees": "...", "description": "..."} | null, "hasReplyNeeded": true|false, "replyDraft": {"subject": "...", "to": "...", "replyBody": "..."} | null, "hasTasks": true|false, "tasks": [{"title": "...", "extractedReason": "...", "deadline": "..."|null}]}
`;

  let raw = "";
  try {
    raw = await callOpenRouterJSON(prompt);
    const cleaned = raw.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
    const jsonString = cleaned.match(/\{[\s\S]*\}/)?.[0];
    if (!jsonString) {
      console.error("AI Proposal: No JSON found in output. Raw:", raw);
      return fallback;
    }
    const parsed = JSON.parse(jsonString);
    const safeData = {
      hasCalendarEvent: typeof parsed.hasCalendarEvent === "boolean" ? parsed.hasCalendarEvent : false,
      calendarEvent: parsed.hasCalendarEvent === true && parsed.calendarEvent && typeof parsed.calendarEvent === "object"
        ? parsed.calendarEvent
        : null,
      hasReplyNeeded: typeof parsed.hasReplyNeeded === "boolean" ? parsed.hasReplyNeeded : false,
      replyDraft: parsed.hasReplyNeeded === true && parsed.replyDraft && typeof parsed.replyDraft === "object"
        ? parsed.replyDraft
        : null,
      hasTasks: typeof parsed.hasTasks === "boolean" ? parsed.hasTasks : false,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };
    return proposalSchema.parse(safeData);
  } catch (error) {
    console.error("AI Proposal Extraction Error:", error);
    console.error("AI Proposal Raw Output:", raw);
    return fallback;
  }
}
