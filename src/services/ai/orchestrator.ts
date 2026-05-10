import { z } from "zod";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const LLM_GATEKEEPER = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";
const LLM_PLANNER = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";

async function callOpenRouter(model: string, messages: { role: string; content: string }[], maxTokens = 512): Promise<string> {
  const enforceZDR = process.env.OPENROUTER_ENFORCE_ZDR !== 'false';
  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
      "HTTP-Referer": "https://ver-eight-plum.vercel.app",
      "X-Title": "ver",
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
      top_p: 0.95,
      stream: false,
      provider: enforceZDR ? { zdr: true } : undefined,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 429) throw new Error("RATE_LIMIT_EXCEEDED");
    if (errText.includes("No allowed providers") || errText.includes("ZDR") || errText.includes("data policy") || errText.includes("guardrail") || response.status === 404 || response.status === 502) throw new Error("ZDR_UNAVAILABLE");
    throw new Error(`OpenRouter API error (${model}): ${response.status} ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

// ────────────────────────────────────────
// 🟢 Gatekeeper: Intent Analysis
// ────────────────────────────────────────

export type Intent = {
  mode: "chat" | "task";
  complexity: "low" | "medium" | "high";
  requiresTools: boolean;
  latencyPriority: boolean; // true = speed-first, false = accuracy-first
};

export async function analyzeIntent(prompt: string): Promise<Intent> {
  const systemMessage = `You are an intent classifier. Analyze the user's message and respond with ONLY a JSON object matching this exact schema:
{
  "mode": "chat" | "task",
  "complexity": "low" | "medium" | "high",
  "requiresTools": boolean,
  "latencyPriority": boolean
}

Rules:
- mode="chat": Simple conversation, greetings, checking existing tasks/calendar, single-step actions (add a task, sync emails).
- mode="task": Requires multiple steps, research, planning, or execution across several domains (plan a campaign, create a proposal, automate a workflow).
- complexity: "low" for simple queries, "medium" for moderate multi-step, "high" for complex research/planning.
- requiresTools: true if external tools (search, calendar, email, DB) are needed.
- latencyPriority: true if the user needs a fast response (casual questions, quick checks), false if accuracy matters more (reports, planning).

Respond with ONLY the JSON object, no other text.`;

  const raw = await callOpenRouter(LLM_GATEKEEPER, [
    { role: "system", content: systemMessage },
    { role: "user", content: prompt },
  ], 128);

  try {
    const jsonMatch = raw.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const mode = parsed.mode === "task" ? "task" : "chat";
      const complexity = ["low", "medium", "high"].includes(parsed.complexity) ? parsed.complexity : "low";
      return {
        mode,
        complexity,
        requiresTools: Boolean(parsed.requiresTools),
        latencyPriority: Boolean(parsed.latencyPriority),
      };
    }
  } catch {
    // fall through to default
  }

  return { mode: "chat", complexity: "low", requiresTools: false, latencyPriority: true };
}

// ────────────────────────────────────────
// 🟡 Planner: Zod Schema & Types
// ────────────────────────────────────────

export type PlanTaskType = "web_search" | "text_generate" | "code_execute" | "api_call";

const PlanTaskSchema = z.object({
  id: z.number().int().positive(),
  type: z.enum(["web_search", "text_generate", "code_execute", "api_call"]),
  input: z.string().min(1, "input は空にできません"),
  output: z.string().min(1, "output は空にできません"),
  depends_on: z.array(z.number().int().nonnegative()),
  retry: z.number().int().min(0).max(5),
});

const PlanSchema = z.object({
  tasks: z.array(PlanTaskSchema).min(1, "tasks は少なくとも1つ必要です"),
});

export type PlanTask = z.infer<typeof PlanTaskSchema>;
export type Plan = z.infer<typeof PlanSchema>;

// ────────────────────────────────────────
// Semantic Validation (意味的バリデーション)
// ────────────────────────────────────────

type ValidationErrorType = "format_error" | "semantic_error" | "hallucination" | "missing_dependency";

interface ValidationError {
  type: ValidationErrorType;
  taskId: number;
  message: string;
}

function semanticValidate(plan: Plan): ValidationError[] {
  const errors: ValidationError[] = [];
  const taskIds = new Set(plan.tasks.map((t) => t.id));

  for (const task of plan.tasks) {
    // 1. input の実行可能性チェック（タイプ別）
    if (task.type === "web_search" && task.input.length < 5) {
      errors.push({
        type: "semantic_error",
        taskId: task.id,
        message: `Task ${task.id}: web_search の input が短すぎます（${task.input.length}文字）。具体的な検索クエリが必要です。`,
      });
    }

    if (task.type === "api_call" && task.input.length < 10) {
      errors.push({
        type: "semantic_error",
        taskId: task.id,
        message: `Task ${task.id}: api_call の input にAPI名やエンドポイントの具体的な記述がありません。`,
      });
    }

    // 2. output の具体性チェック
    if (task.output.length < 5) {
      errors.push({
        type: "semantic_error",
        taskId: task.id,
        message: `Task ${task.id}: output の記述が曖昧です。期待する出力データの形式を具体的に記述してください。`,
      });
    }

    // 3. depends_on の整合性チェック
    for (const depId of task.depends_on) {
      if (!taskIds.has(depId)) {
        errors.push({
          type: "missing_dependency",
          taskId: task.id,
          message: `Task ${task.id}: depends_on に存在しないタスクID ${depId} が指定されています。`,
        });
      }
    }

    // 4. 自己依存チェック
    if (task.depends_on.includes(task.id)) {
      errors.push({
        type: "hallucination",
        taskId: task.id,
        message: `Task ${task.id}: 自分自身に依存しています。循環依存は許可されません。`,
      });
    }

    // 5. input が汎用的すぎないかチェック（ハルシネーション検出）
    const vaguePatterns = ["調べる", "確認する", "処理する", "実行する", "対応する", "まとめる", "作成する"];
    const isVague = vaguePatterns.some((p) => task.input === p || task.input.trim() === p);
    if (isVague) {
      errors.push({
        type: "hallucination",
        taskId: task.id,
        message: `Task ${task.id}: input "${task.input}" は曖昧すぎます。具体的なアクション内容を記述してください。`,
      });
    }
  }

  // 6. 循環依存チェック（DAG検証）
  const visited = new Set<number>();
  const visiting = new Set<number>();
  const taskMap = new Map(plan.tasks.map((t) => [t.id, t]));

  function hasCycle(id: number): boolean {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    const t = taskMap.get(id);
    if (t) {
      for (const dep of t.depends_on) {
        if (hasCycle(dep)) return true;
      }
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  }

  for (const task of plan.tasks) {
    if (hasCycle(task.id)) {
      errors.push({
        type: "hallucination",
        taskId: task.id,
        message: `Task ${task.id}: 循環依存が検出されました。`,
      });
      break;
    }
  }

  return errors;
}

// ────────────────────────────────────────
// Few-shot Planner Prompt
// ────────────────────────────────────────

function buildPlannerPrompt(): string {
  return `あなたは高度なAIプランナーです。ユーザーから複雑な業務依頼を受け取り、Executorが直接実行できるレベルまで具体的な実行ステップに分解した計画を作成してください。

以下の厳格なJSONスキーマのみを出力してください。他のテキストは一切含めないでください。

typeは必ず "web_search" | "text_generate" | "code_execute" | "api_call" のいずれかにしてください。
depends_on は先行タスクのIDの配列（依存なしの場合は空配列 []）を指定してください。
retry は許容リトライ回数（0〜5の整数）を指定してください。

【超重要ルール】
- input は「Executorがそのまま実行できる具体的な指示」でなければなりません。
- "調べる"、"確認する"、"処理する" のような曖昧な1語は絶対に禁止です。
- web_search の input は「具体的な検索クエリ文」にしてください。
- api_call の input は「API名 + エンドポイント + パラメータ」を含めてください。
- output は「返ってくるデータの形式と内容」を具体的に記述してください。

【良い例 1】
ユーザー: 「来週の天気予報を調べて、雨の日にはリモートワークの予定を入れて」
{
  "tasks": [
    {
      "id": 1,
      "type": "web_search",
      "input": "東京 天気予報 来週 2026年4月27日〜5月3日 日別",
      "output": "日付ごとの天気（晴れ/曇り/雨）と降水確率のリスト",
      "depends_on": [],
      "retry": 2
    },
    {
      "id": 2,
      "type": "text_generate",
      "input": "Step 1の天気予報データから降水確率50%以上の日を抽出し、それぞれの日付に対して「リモートワーク」というタイトルの終日カレンダーイベントのJSONを生成する",
      "output": "{ date: string, title: 'リモートワーク', isAllDay: true }[] の配列",
      "depends_on": [1],
      "retry": 1
    },
    {
      "id": 3,
      "type": "api_call",
      "input": "Google Calendar API - events.insert を使用し、Step 2で生成された各イベントJSONをプライマリカレンダーに登録する",
      "output": "登録成功した各イベントのeventIdとステータスコード",
      "depends_on": [2],
      "retry": 2
    }
  ]
}

【良い例 2】
ユーザー: 「競合のA社について調べて、比較資料を作って」
{
  "tasks": [
    {
      "id": 1,
      "type": "web_search",
      "input": "A社 企業情報 設立年 従業員数 主要サービス 2026年最新",
      "output": "A社の基本情報（設立年・従業員数・主要サービス一覧・直近の売上規模）",
      "depends_on": [],
      "retry": 2
    },
    {
      "id": 2,
      "type": "web_search",
      "input": "A社 最新ニュース プレスリリース 新サービス 2026年",
      "output": "直近6ヶ月のA社に関するニュース記事のタイトルと概要リスト",
      "depends_on": [],
      "retry": 2
    },
    {
      "id": 3,
      "type": "text_generate",
      "input": "Step 1の企業基本情報とStep 2の最新ニュースを統合し、自社との比較表（サービス内容・強み・弱み・価格帯）をMarkdown表形式で作成する",
      "output": "Markdown形式の比較表（| 項目 | 自社 | A社 | の3列構成）",
      "depends_on": [1, 2],
      "retry": 1
    }
  ]
}

【悪い例（以下のような出力は絶対にしないでください）】
{
  "tasks": [
    {
      "id": 1,
      "type": "web_search",
      "input": "調べる",
      "output": "結果",
      "depends_on": [],
      "retry": 2
    },
    {
      "id": 2,
      "type": "text_generate",
      "input": "まとめる",
      "output": "レポート",
      "depends_on": [1],
      "retry": 1
    }
  ]
}
なぜ悪いか：input が「調べる」「まとめる」では何を調べるのか・何をまとめるのか不明で、Executorが実行不能です。output も「結果」「レポート」では期待するデータ形式がわかりません。`;
}

// ────────────────────────────────────────
// 🟡 Planner: generatePlan (with retry)
// ────────────────────────────────────────

const MAX_PLAN_RETRIES = 3;

export async function generatePlan(prompt: string): Promise<{ markdown: string; plan: Plan }> {
  let lastErrors: string[] = [];

  for (let attempt = 0; attempt <= MAX_PLAN_RETRIES; attempt++) {
    // リトライ時のフィードバックプロンプトを構築
    let retryFeedback = "";
    if (attempt > 0 && lastErrors.length > 0) {
      retryFeedback = `\n\n【前回の出力には以下の問題がありました（リトライ ${attempt}/${MAX_PLAN_RETRIES}）】\n${lastErrors.map((e) => `- ${e}`).join("\n")}\n\n上記の問題を必ず修正してください。`;
    }

    const systemMessage = buildPlannerPrompt() + retryFeedback;

    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
      "HTTP-Referer": "https://ver-eight-plum.vercel.app",
      "X-Title": "ver",
      },
      body: JSON.stringify({
        model: LLM_PLANNER,
        messages: [
          { role: "system", content: systemMessage },
          { role: "user", content: prompt },
        ],
        max_tokens: 4096,
        temperature: 0.2,
        top_p: 0.95,
        stream: false,
        response_format: { type: "json_object" },
        provider: process.env.OPENROUTER_ENFORCE_ZDR !== 'false' ? { zdr: true } : undefined,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 429) throw new Error("RATE_LIMIT_EXCEEDED");
      if (errText.includes("No allowed providers") || errText.includes("ZDR") || errText.includes("data policy") || errText.includes("guardrail") || response.status === 404 || response.status === 502) throw new Error("ZDR_UNAVAILABLE");
      throw new Error(`OpenRouter API error (${LLM_PLANNER}): ${response.status} ${errText}`);
    }

    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content ?? "{}";

    // ── Step 1: JSONパース ──
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      lastErrors = [`[format_error] JSONパースに失敗しました。有効なJSONのみを出力してください。生データ: ${raw.substring(0, 200)}`];
      console.warn(`[Planner] Attempt ${attempt + 1}: JSON parse failed`);
      continue;
    }

    // ── Step 2: Zod構文バリデーション ──
    const zodResult = PlanSchema.safeParse(parsed);
    if (!zodResult.success) {
      lastErrors = zodResult.error.issues.map(
        (issue) => `[format_error] ${issue.path.join(".")}: ${issue.message}`
      );
      console.warn(`[Planner] Attempt ${attempt + 1}: Zod validation failed`, lastErrors);
      continue;
    }
    const plan = zodResult.data;

    // ── Step 3: 意味的バリデーション ──
    const semanticErrors = semanticValidate(plan);
    if (semanticErrors.length > 0) {
      lastErrors = semanticErrors.map((e) => `[${e.type}] ${e.message}`);
      console.warn(`[Planner] Attempt ${attempt + 1}: Semantic validation failed`, lastErrors);
      continue;
    }

    // ── 全チェック通過 ──
    console.log(`[Planner] Plan generated successfully on attempt ${attempt + 1}`);

    let md = "AI社員として以下の実行計画を作成しました：\n\n";
    plan.tasks.forEach((t) => {
      const deps = t.depends_on.length > 0 ? ` (依存: Step ${t.depends_on.join(", ")})` : "";
      md += `**Step ${t.id}: [${t.type}]**${deps}\n- Input: ${t.input}\n- Output: ${t.output}\n- Retry: ${t.retry}回\n\n`;
    });
    md += "※詳細なタスク実行（Supervisor & Executor）はPhase 2で順次稼働します。";

    return { markdown: md, plan };
  }

  // 全リトライ失敗
  throw new Error(
    `プランの生成に${MAX_PLAN_RETRIES}回リトライしましたが、有効な計画を出力できませんでした。最後のエラー:\n${lastErrors.join("\n")}`
  );
}
