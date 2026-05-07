const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const LLM_REFLECTOR = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free";

export type Reflection = {
  success: boolean;
  reason: string;
  action: "continue" | "retry" | "replan" | "abort";
};

async function callOpenRouter(
  messages: { role: string; content: string }[],
  maxTokens = 256
): Promise<string> {
  const enforceZDR = process.env.OPENROUTER_ENFORCE_ZDR !== 'false';
  const response = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
    },
    body: JSON.stringify({
      model: LLM_REFLECTOR,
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
    throw new Error(`OpenRouter API error (${LLM_REFLECTOR}): ${response.status} ${errText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

export async function evaluateTaskResult(
  taskState: { id: number; type: string; input: string; retry: number },
  output: string
): Promise<Reflection> {
  const systemMessage = `You are a task evaluator. You will receive information about an AI task that was executed and its output.
Your job is to evaluate whether the task succeeded and decide the next action.

Respond with ONLY a JSON object matching this exact schema:
{
  "success": boolean,
  "reason": "brief explanation of the evaluation",
  "action": "continue" | "retry" | "replan" | "abort"
}

Action selection rules:
- "continue": Task succeeded and the workflow can proceed to the next step.
- "retry": Task failed due to a transient error (network timeout, empty result) and should be retried immediately.
- "replan": Task failed in a way that suggests the original plan needs to be revised (wrong approach, missing dependency).
- "abort": Task failed critically and cannot be recovered (invalid credentials, forbidden resource, unrecoverable error).

Be logical and conservative — only choose "continue" if the output clearly indicates success.`;

  const userMessage = `Task info:
- ID: ${taskState.id}
- Type: ${taskState.type}
- Input: ${taskState.input}
- Retry attempts remaining: ${taskState.retry}

Task output:
${output}`;

  const raw = await callOpenRouter(
    [
      { role: "system", content: systemMessage },
      { role: "user", content: userMessage },
    ],
    256
  );

  try {
    const jsonMatch = raw.match(/\{[\s\S]*?\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      const action = ["continue", "retry", "replan", "abort"].includes(parsed.action)
        ? (parsed.action as Reflection["action"])
        : "abort";
      return {
        success: Boolean(parsed.success),
        reason: typeof parsed.reason === "string" ? parsed.reason : "No reason provided",
        action,
      };
    }
  } catch {
    // fall through to default
  }

  return {
    success: false,
    reason: "Failed to parse evaluator response",
    action: "abort",
  };
}
