import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fetchUnreadEmails } from "@/services/email/fetcher";
import { fetchUpcomingEvents } from "@/services/calendar/fetcher";
import { analyzeEmail, extractTasksFromCalendar } from "@/services/ai/secretary";
import { findRelevantMemories, saveMemory } from "@/services/ai/memory";
import { getGoogleClient } from "@/lib/google-api";
import { analyzeIntent, generatePlan } from "@/services/ai/orchestrator";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct";

export const maxDuration = 60;

interface OpenRouterMessage {
    role: "system" | "user" | "assistant" | "tool";
    content: string | null;
    tool_calls?: OpenRouterToolCall[];
    tool_call_id?: string;
    name?: string;
}

interface OpenRouterToolCall {
    id: string;
    type: "function";
    function: {
        name: string;
        arguments: string;
    };
}

interface OpenRouterResponse {
    choices: Array<{
        message: {
            role: string;
            content: string | null;
            tool_calls?: OpenRouterToolCall[];
        };
        finish_reason: string;
    }>;
}

async function callOpenRouterAPI(messages: OpenRouterMessage[], tools?: object[]): Promise<OpenRouterResponse> {
    const enforceZDR = process.env.OPENROUTER_ENFORCE_ZDR !== 'false';
    const body: Record<string, unknown> = {
        model: OPENROUTER_MODEL,
        messages,
        max_tokens: 4096,
        temperature: 0.1, // 低めにして忠実度を上げる
        top_p: 0.95,
        stream: false,
        provider: enforceZDR ? { zdr: true } : undefined,
    };
    if (tools && tools.length > 0) {
        body.tools = tools;
        body.tool_choice = "auto";
    }
    const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
            "HTTP-Referer": "https://ver-eight-plum.vercel.app",
            "X-Title": "VER",
        },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const errText = await response.text();
        if (response.status === 429) throw new Error("RATE_LIMIT_EXCEEDED");
        if (errText.includes("No allowed providers") || errText.includes("ZDR") || errText.includes("data policy") || errText.includes("guardrail") || response.status === 404 || response.status === 502) throw new Error("ZDR_UNAVAILABLE");
        throw new Error(`OpenRouter API error: ${response.status} ${errText}`);
    }
    return await response.json();
}

async function callOpenRouterAPIStreaming(messages: OpenRouterMessage[]): Promise<ReadableStream<Uint8Array>> {
    const enforceZDR = process.env.OPENROUTER_ENFORCE_ZDR !== 'false';
    const body = {
        model: OPENROUTER_MODEL,
        messages,
        max_tokens: 4096,
        temperature: 0.3,
        top_p: 0.95,
        stream: true,
        provider: enforceZDR ? { zdr: true } : undefined,
    };
    const response = await fetch(OPENROUTER_API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY?.trim()}`,
            "HTTP-Referer": "https://ver-eight-plum.vercel.app",
            "X-Title": "VER",
        },
        body: JSON.stringify(body),
    });

    if (!response.ok || !response.body) {
        const errText = await response.text();
        if (response.status === 429) throw new Error("RATE_LIMIT_EXCEEDED");
        if (errText.includes("No allowed providers") || errText.includes("ZDR") || errText.includes("data policy") || errText.includes("guardrail") || response.status === 404 || response.status === 502) throw new Error("ZDR_UNAVAILABLE");
        throw new Error(`OpenRouter API streaming error: ${response.status} ${errText}`);
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const nvidiaStream = response.body;

    return new ReadableStream({
        async start(controller) {
            const reader = nvidiaStream.getReader();
            let buffer = "";
            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    buffer += decoder.decode(value, { stream: true });
                    const lines = buffer.split("\n");
                    buffer = lines.pop() || "";
                    for (const line of lines) {
                        const target = line.trim();
                        if (!target || target === "data: [DONE]") continue;
                        if (target.startsWith("data: ")) {
                            try {
                                const json = JSON.parse(target.substring(6));
                                const content = json.choices[0]?.delta?.content || "";
                                if (content) controller.enqueue(encoder.encode(content));
                            } catch (e) {}
                        }
                    }
                }
            } catch (err) {
                controller.error(err);
            } finally {
                controller.close();
            }
        },
    });
}

const toolDefinitions = [
    {
        type: "function",
        function: {
            name: "createTask",
            description: "新しいタスクを登録します。",
            parameters: {
                type: "object",
                properties: {
                    title: { type: "string" },
                    priority: { type: "string", enum: ["HIGH", "MEDIUM", "LOW"] },
                },
                required: ["title"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "createCalendarEvent",
            description: "Googleカレンダーに予定を登録します。",
            parameters: {
                type: "object",
                properties: {
                    title: { type: "string" },
                    startTime: { type: "string" },
                    endTime: { type: "string" },
                    isAllDay: { type: "boolean" },
                },
                required: ["title", "startTime", "endTime"],
            },
        },
    },
    {
        type: "function",
        function: {
            name: "syncEmails",
            description: "メールを同期します。",
            parameters: { type: "object", properties: {} },
        },
    },
];

export async function POST(request: NextRequest) {
    try {
        const session = await auth();
        if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });
        const userId = session.user.id;
        const { messages: userMessages } = await request.json();
        const lastUserMessage = userMessages[userMessages.length - 1]?.content ?? "";

        // 🟢 1. 意図解析 (Gatekeeper)
        const intent = await analyzeIntent(lastUserMessage);
        
        // 🟢 2. コンテキスト取得 (軽量化)
        const [tasks, userRecord, calendarEvents] = await Promise.all([
            prisma.taskItem.findMany({ where: { userId, status: "TODO" }, take: 5 }),
            prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } }),
            fetchUpcomingEvents(userId, 5).catch(() => []),
        ]);

        const nowDate = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
        const systemPrompt = `あなたは専属COO「VER」です。現在: ${nowDate}。
[予定] ${calendarEvents.map(e => e.title).join(", ")}
[タスク] ${tasks.map(t => t.title).join(", ")}
ルール: 日本語で簡潔に。挨拶には挨拶で返し、具体的な指示がある時のみツールを使用してください。`;

        const messages: OpenRouterMessage[] = [{ role: "system", content: systemPrompt }, ...userMessages];

        // 🟢 3. ツール実行関数定義
        async function executeTools(msg: any) {
            const results = [];
            for (const tc of msg.tool_calls) {
                const args = JSON.parse(tc.function.arguments);
                let tr;
                if (tc.function.name === "createTask") {
                    await prisma.taskItem.create({ data: { userId, title: args.title, priority: args.priority || "MEDIUM" } });
                    tr = { message: `タスク「${args.title}」を登録しました。` };
                } else if (tc.function.name === "createCalendarEvent") {
                    const { calendar } = await getGoogleClient(userId);
                    let start = args.isAllDay ? { date: new Date(args.startTime).toLocaleDateString("sv-SE") } : { dateTime: args.startTime };
                    let end = args.isAllDay ? { date: new Date(new Date(args.startTime).getTime() + 86400000).toLocaleDateString("sv-SE") } : { dateTime: args.endTime };
                    await calendar.events.insert({ calendarId: "primary", requestBody: { summary: args.title, start, end } });
                    tr = { message: `カレンダーに「${args.title}」を登録しました。` };
                } else if (tc.function.name === "syncEmails") {
                    const fetched = await fetchUnreadEmails(userId);
                    for (const m of fetched) {
                        // 重複チェック
                        const existing = await prisma.emailItem.findUnique({ where: { messageId: m.id } });
                        if (existing) continue;

                        const ai = await analyzeEmail(m.subject, m.sender, m.body || "");
                        await prisma.emailItem.create({ data: { userId, messageId: m.id, subject: m.subject, sender: m.sender, snippet: m.snippet, priority: ai.priority, summary: ai.summary } });
                    }
                    tr = { message: `${fetched.length}件のメールを同期完了。` };
                }
                results.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(tr) });
            }
            return results;
        }

        // 🟢 4. ツールループ (厳格ガード付)
        let reload = false;
        const isActionRequested = /予定|カレンダー|メール|タスク|登録|同期|調べて/i.test(lastUserMessage) || intent.mode === "task";

        if (isActionRequested) {
            for (let i = 0; i < 2; i++) {
                const res = await callOpenRouterAPI(messages, toolDefinitions);
                const msg = res.choices[0].message;
                if (res.choices[0].finish_reason !== "tool_calls" || !msg.tool_calls) break;
                
                messages.push({ role: "assistant", content: msg.content, tool_calls: msg.tool_calls });
                const toolMsgs = await executeTools(msg);
                messages.push(...(toolMsgs as any));
                reload = true;
            }
        }

        // 🔵 5. 最終ストリーミング回答
        // 文脈の重複を防ぐため、role と content のみを抽出
        const finalContext = messages.map(m => ({ role: m.role, content: m.content }));
        const stream = await callOpenRouterAPIStreaming(finalContext as any);
        
        return new Response(stream, {
            headers: { 
                "Content-Type": "text/plain; charset=utf-8", 
                "X-Reload-Needed": reload ? "true" : "false",
                "X-Accel-Buffering": "no"
            },
        });

    } catch (e: any) {
        console.error(e);
        if (e.message === "ZDR_UNAVAILABLE") {
            const encoder = new TextEncoder();
            const stream = new ReadableStream({
                start(controller) {
                    controller.enqueue(encoder.encode("現在、データ保護要件を満たすAIプロバイダーが利用できません。しばらく時間をおいて再度お試しください。"));
                    controller.close();
                }
            });
            return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Reload-Needed": "false", "X-Accel-Buffering": "no" } });
        }
        if (e.message === "RATE_LIMIT_EXCEEDED" || e.message?.includes("上限に達しました")) {
            const encoder = new TextEncoder();
            const stream = new ReadableStream({
                start(controller) {
                    controller.enqueue(encoder.encode("現在、OpenRouterの無料AIモデルが世界中で混雑しており、一時的な利用制限がかかっています。\n恐れ入りますが、数分ほど時間をおいてから再度お試しください。（※このメッセージは無料枠特有の制限により表示されています）"));
                    controller.close();
                }
            });
            return new Response(stream, {
                headers: { 
                    "Content-Type": "text/plain; charset=utf-8", 
                    "X-Reload-Needed": "false",
                    "X-Accel-Buffering": "no"
                },
            });
        }
        return new Response("Internal Server Error", { status: 500 });
    }
}
