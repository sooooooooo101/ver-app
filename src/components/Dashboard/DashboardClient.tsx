"use client";

import { useRef, useState, useEffect, memo, startTransition } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type ProposalType = "EMAIL_REPLY" | "CREATE_TASK" | "REGISTER_CALENDAR";
type ProposalStatus = "PENDING" | "APPROVED" | "REJECTED";

interface Proposal {
  id: string;
  type: ProposalType;
  status: ProposalStatus;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  createdAt: Date | string;
  sourceEmail?: { subject: string; sender: string } | null;
}

interface ManualTask {
  id: string;
  title: string;
  description?: string | null;
  deadline?: string | Date | null;
  priority: "HIGH" | "MEDIUM" | "LOW";
  completedAt?: string | Date | null;
  createdAt: string | Date;
  source: string;
}

interface CombinedTask {
  _source: "gmail" | "manual" | "notion";
  id: string;
  title: string;
  deadline?: string | Date | null;
  createdAt: string | Date;
  status?: string;
  extractedReason?: string;
  description?: string | null;
  priority?: "HIGH" | "MEDIUM" | "LOW";
  completedAt?: string | Date | null;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getHour(): number {
  return new Date().getHours();
}

function getGreeting(): string {
  const h = getHour();
  if (h < 12) return "おはようございます";
  if (h < 18) return "こんにちは";
  return "お疲れ様です";
}

interface ChatMessageProps {
  msg: ChatMessage;
  i: number;
  editingIndex: number | null;
  editingText: string;
  isChatting: boolean;
  onEditMessage: (i: number, content: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (i: number) => void;
  onEditingTextChange: (text: string) => void;
}

const MemoizedChatMessage = memo(function ChatMessageItem({
  msg,
  i,
  editingIndex,
  editingText,
  isChatting,
  onEditMessage,
  onCancelEdit,
  onSaveEdit,
  onEditingTextChange,
}: ChatMessageProps) {
  return (
    <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
      {msg.role === "assistant" && (
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center flex-shrink-0 mr-2 mt-0.5">
          <span className="text-on-primary font-black text-[9px]">V</span>
        </div>
      )}
      {msg.role === "user" && editingIndex === i ? (
        <div className="w-full max-w-[80%] flex flex-col gap-2 items-end">
          <textarea
            className="w-full bg-primary/10 border border-primary/40 rounded-2xl rounded-br-sm px-4 py-2.5 text-sm text-on-surface resize-none focus:outline-none focus:border-primary/70 transition-colors"
            rows={3}
            value={editingText}
            onChange={(e) => onEditingTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) onSaveEdit(i);
              if (e.key === "Escape") onCancelEdit();
            }}
            autoFocus
          />
          <div className="flex gap-2">
            <button onClick={onCancelEdit} className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-on-surface-variant hover:bg-white/10 transition-colors">キャンセル</button>
            <button onClick={() => onSaveEdit(i)} disabled={isChatting || !editingText.trim()} className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-primary to-secondary text-[#002388] text-xs font-bold hover:opacity-90 active:scale-95 transition-all disabled:opacity-40">保存して再生成</button>
          </div>
        </div>
      ) : (
        <div className={`group relative max-w-[80%] ${msg.role === "user" ? "flex flex-col items-end gap-1" : ""}`}>
          <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${msg.role === "user" ? "bg-primary/20 text-on-surface rounded-br-sm whitespace-pre-wrap" : "bg-white/5 text-on-surface rounded-bl-sm"}`}>
            {msg.content === "" && msg.role === "assistant" ? (
              <span className="flex items-center gap-1.5 text-on-surface-variant">
                <span className="w-1 h-1 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }}></span>
                <span className="w-1 h-1 rounded-full bg-primary animate-bounce" style={{ animationDelay: "150ms" }}></span>
                <span className="w-1 h-1 rounded-full bg-primary animate-bounce" style={{ animationDelay: "300ms" }}></span>
              </span>
            ) : msg.role === "assistant" ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                  strong: ({ children }) => <strong className="font-bold text-[#B8C3FF]">{children}</strong>,
                  ul: ({ children }) => <ul className="list-disc list-inside space-y-1 mb-2">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 mb-2">{children}</ol>,
                  li: ({ children }) => <li className="text-sm">{children}</li>,
                  h1: ({ children }) => <h1 className="text-base font-bold text-[#B8C3FF] mb-2">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-sm font-bold text-[#B8C3FF] mb-1.5">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-sm font-semibold text-[#B8C3FF] mb-1">{children}</h3>,
                  code: ({ children }) => <code className="bg-white/10 rounded px-1 py-0.5 text-xs font-mono">{children}</code>,
                  blockquote: ({ children }) => <blockquote className="border-l-2 border-primary/40 pl-3 italic text-on-surface-variant">{children}</blockquote>,
                }}
              >
                {msg.content}
              </ReactMarkdown>
            ) : msg.content}
          </div>
          {msg.role === "user" && !isChatting && (
            <button onClick={() => onEditMessage(i, msg.content)} className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 transition-all text-[10px] text-on-surface-variant" title="編集して再生成">
              <span className="material-symbols-outlined text-[12px]">edit</span>編集
            </button>
          )}
        </div>
      )}
    </div>
  );
});

const ChatInputForm = memo(function ChatInputForm({
  isChatting,
  isSyncing,
  hasMessages,
  onSync,
  onClearChat,
  onSubmit,
  onStop,
}: {
  isChatting: boolean;
  isSyncing: boolean;
  hasMessages: boolean;
  onSync: () => void;
  onClearChat: () => void;
  onSubmit: (text: string) => void;
  onStop: () => void;
}) {
  const [chatInput, setChatInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || isChatting) return;
    setChatInput("");
    onSubmit(trimmed);
  };

  return (
    <form onSubmit={handleSubmit} className="glass rounded-2xl p-3 flex items-center gap-3 shadow-2xl shadow-black/40">
      <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center cursor-pointer hover:bg-white/10 transition-colors flex-shrink-0" onClick={onSync} title="メールを同期">
        <span className={`material-symbols-outlined text-primary ${isSyncing ? "animate-spin" : ""}`} style={{ fontVariationSettings: "'FILL' 1" }}>sync</span>
      </div>
      <input
        className="bg-transparent border-none focus:ring-0 text-on-surface placeholder:text-on-surface-variant/40 w-full font-medium text-sm"
        placeholder={isChatting ? "VERが考えています..." : "今日は何を整理しましょうか？"}
        type="text"
        value={chatInput}
        onChange={(e) => setChatInput(e.target.value)}
        disabled={isChatting}
      />
      {hasMessages && (
        <button type="button" onClick={onClearChat} disabled={isChatting} className="w-10 h-10 flex-shrink-0 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all disabled:opacity-40" title="履歴を削除">
          <span className="material-symbols-outlined text-on-surface-variant text-sm">delete</span>
        </button>
      )}
      {isChatting ? (
        <button type="button" onClick={onStop} className="w-10 h-10 flex-shrink-0 rounded-xl bg-red-500/20 text-red-400 border border-red-500/50 flex items-center justify-center hover:bg-red-500/30 active:scale-95 transition-all" title="生成を停止">
          <span className="material-symbols-outlined select-none">stop</span>
        </button>
      ) : (
        <button type="submit" disabled={!chatInput.trim()} className="w-10 h-10 flex-shrink-0 rounded-xl bg-gradient-to-r from-primary to-secondary flex items-center justify-center scale-95 active:scale-90 transition-transform disabled:opacity-40" title="送信">
          <span className="material-symbols-outlined text-[#002388]">send</span>
        </button>
      )}
    </form>
  );
});

export function DashboardClient({
  initialEmails,
  initialTasks,
  initialLogs,
  initialProposals,
  initialCalendarDrafts,
  initialCustomPrompt,
  initialAutoCalendarEnabled,
  initialPushEnabled,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialEmails: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialTasks: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialLogs: any[];
  initialProposals: Proposal[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialCalendarDrafts?: any[];
  initialCustomPrompt?: string;
  initialAutoCalendarEnabled?: boolean;
  initialPushEnabled?: boolean;
}) {
  const router = useRouter();
  const [emails] = useState(initialEmails || []);
  const [tasks, setTasks] = useState(initialTasks || []);
  const [logs] = useState(initialLogs || []);
  const [proposals, setProposals] = useState<Proposal[]>(initialProposals || []);
  const [calendarDrafts] = useState(initialCalendarDrafts || []);
  const [isSyncing, setIsSyncing] = useState(false);
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [loadingTaskIds, setLoadingTaskIds] = useState<Set<string>>(new Set());

  // Notion tasks state (read-only)
  const [notionTasks, setNotionTasks] = useState<CombinedTask[]>([]);

  // Manual tasks state
  const [manualTasks, setManualTasks] = useState<ManualTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [editingManualTask, setEditingManualTask] = useState<ManualTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editPriority, setEditPriority] = useState<"HIGH" | "MEDIUM" | "LOW">("MEDIUM");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Settings modal state
  const [showSettings, setShowSettings] = useState(false);
  const [customPrompt, setCustomPrompt] = useState(initialCustomPrompt ?? "");
  const [isSavingPrompt, setIsSavingPrompt] = useState(false);

  const [autoCalendarEnabled, setAutoCalendarEnabled] = useState(initialAutoCalendarEnabled ?? false);
  const [pushEnabled, setPushEnabled] = useState(initialPushEnabled ?? false);
  const [isDeletingData, setIsDeletingData] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [confirmDeleteType, setConfirmDeleteType] = useState<"data" | "account" | null>(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatting, setIsChatting] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("VER_CHAT_HISTORY");
      if (saved) {
        const parsed: ChatMessage[] = JSON.parse(saved);
        if (Array.isArray(parsed)) setChatMessages(parsed);
      }
    } catch {
      // parse 失敗時は無視
    }
  }, []);

  useEffect(() => {
    // Scroll immediately (visual feedback)
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
    // Debounce localStorage write to avoid blocking the main thread on every streaming chunk
    const timer = setTimeout(() => {
      localStorage.setItem("VER_CHAT_HISTORY", JSON.stringify(chatMessages));
    }, 400);
    return () => clearTimeout(timer);
  }, [chatMessages]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/agents/secretary/tasks");
        if (!res.ok) return;
        const data = await res.json() as Array<{
          id: string;
          source: "gmail" | "manual" | "notion";
          title: string;
          description: string | null;
          deadline: string | null;
          priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | null;
          isCompleted: boolean;
          createdAt: string;
          externalUrl: string | null;
          metadata: Record<string, unknown>;
        }>;

        setManualTasks(
          data
            .filter((t) => t.source === "manual")
            .map((t) => ({
              id: t.id.replace("manual-", ""),
              title: t.title,
              description: t.description,
              deadline: t.deadline,
              priority: (t.priority ?? "MEDIUM") as "HIGH" | "MEDIUM" | "LOW",
              completedAt: (t.metadata.completedAt as string | null | undefined) ?? null,
              createdAt: t.createdAt,
              source: "manual",
            }))
        );

        setNotionTasks(
          data
            .filter((t) => t.source === "notion")
            .map((t) => ({
              _source: "notion" as const,
              id: t.id.replace("notion-", ""),
              title: t.title,
              deadline: t.deadline,
              createdAt: t.createdAt,
              status: t.isCompleted ? ("DONE" as const) : ("TODO" as const),
              priority: (t.priority ?? "MEDIUM") as "HIGH" | "MEDIUM" | "LOW",
              completedAt: t.isCompleted ? t.createdAt : null,
            }))
        );
      } catch (e) {
        console.error("Secretary tasks fetch error:", e);
      }
    })();
  }, []);

  const urlBase64ToUint8Array = (base64String: string): ArrayBuffer => {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const arr = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i++) arr[i] = rawData.charCodeAt(i);
    return arr.buffer;
  };

  const handleToggleAutoCalendar = (value: boolean) => {
    setAutoCalendarEnabled(value);
    (async () => {
      try {
        await fetch("/api/user/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ autoCalendarEnabled: value }),
        });
        toast.success(value ? "カレンダー自動登録を設定しました。" : "カレンダー自動登録を解除しました。");
      } catch {
        setAutoCalendarEnabled(!value);
        toast.error("設定の保存に失敗しました。");
      }
    })();
  };

  const handleTogglePush = (value: boolean) => {
    const previousState = !value;
    setPushEnabled(value);

    (async () => {
      if (value) {
        if (!("Notification" in window)) {
          setPushEnabled(previousState);
          toast.error("このブラウザはプッシュ通知に対応していません。");
          return;
        }
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setPushEnabled(previousState);
          toast.error("通知の許可が得られませんでした。");
          return;
        }

        try {
          const keyRes = await fetch("/api/notifications/vapid-public-key");
          if (!keyRes.ok) throw new Error("Key fetch failed");
          const { publicKey } = await keyRes.json();

          const registration = await navigator.serviceWorker.register("/sw.js");
          await navigator.serviceWorker.ready;

          const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(publicKey),
          });

          const subJson = subscription.toJSON();
          await fetch("/api/notifications/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: subJson.endpoint, keys: subJson.keys }),
          });

          await fetch("/api/user/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pushEnabled: true }),
          });
          toast.success("プッシュ通知をオンにしました。");
        } catch (e) {
          console.error("Push subscription error:", e);
          setPushEnabled(previousState);
          toast.error("プッシュ通知設定に失敗しました。");
        }
      } else {
        try {
          const registration = await navigator.serviceWorker.getRegistration("/sw.js");
          if (registration) {
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) {
              await fetch("/api/notifications/subscribe", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ endpoint: subscription.endpoint }),
              });
              await subscription.unsubscribe();
            }
          }
          await fetch("/api/user/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pushEnabled: false }),
          });
          toast.success("プッシュ通知をオフにしました。");
        } catch (e) {
          console.error("Push unsubscribe error:", e);
          setPushEnabled(previousState);
          toast.error("プッシュ通知の解除に失敗しました。");
        }
      }
    })();
  };

  const handleClearChat = () => {
    startTransition(() => {
      setChatMessages([]);
    });
    localStorage.removeItem("VER_CHAT_HISTORY");
  };

  const handleSavePrompt = async () => {
    setIsSavingPrompt(true);
    try {
      const res = await fetch("/api/user/prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customPrompt }),
      });
      if (res.ok) {
        toast.success("プロンプトを保存しました。");
        setShowSettings(false);
        router.refresh();
      } else {
        toast.error("保存に失敗しました。");
      }
    } catch {
      toast.error("通信エラーが発生しました。");
    } finally {
      setIsSavingPrompt(false);
    }
  };

  const handleDeleteData = async () => {
    setIsDeletingData(true);
    try {
      const res = await fetch("/api/user/data", { method: "DELETE" });
      if (res.ok) {
        toast.success("データを削除しました");
        setTimeout(() => window.location.reload(), 1500);
      } else {
        toast.error("データの削除に失敗しました");
        setIsDeletingData(false);
      }
    } catch {
      toast.error("通信エラーが発生しました");
      setIsDeletingData(false);
    }
  };

  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      const res = await fetch("/api/user/account", { method: "DELETE" });
      if (res.ok) {
        toast.success("アカウントを削除しました");
        await signOut({ callbackUrl: '/' });
      } else {
        toast.error("アカウントの削除に失敗しました");
        setIsDeletingAccount(false);
      }
    } catch {
      toast.error("通信エラーが発生しました");
      setIsDeletingAccount(false);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleToggleTask = async (taskId: string, currentStatus: string) => {
    if (loadingTaskIds.has(taskId)) return;

    const newStatus = currentStatus === "DONE" ? "TODO" : "DONE";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    setTasks((prev: any[]) =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      prev.map((t: any) => t.id === taskId ? { ...t, status: newStatus } : t)
    );
    setLoadingTaskIds((prev) => new Set(prev).add(taskId));

    try {
      const res = await fetch("/api/tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId }),
      });
      if (!res.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setTasks((prev: any[]) =>
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          prev.map((t: any) => t.id === taskId ? { ...t, status: currentStatus } : t)
        );
        toast.error("タスクの更新に失敗しました。もう一度お試しください。");
      }
    } catch (e) {
      console.error("Toggle task error:", e);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setTasks((prev: any[]) =>
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        prev.map((t: any) => t.id === taskId ? { ...t, status: currentStatus } : t)
      );
      toast.error("通信エラーが発生しました。タスクを更新できませんでした。");
    } finally {
      setLoadingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      const res = await fetch("/api/tasks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId }),
      });
      if (res.ok) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setTasks((prev: any[]) => prev.filter((t: any) => t.id !== taskId));
      }
    } catch (e) {
      console.error("Delete task error:", e);
    }
  };

  const handleAddManualTask = async (title: string) => {
    if (!title.trim()) return;
    setIsAddingTask(true);
    try {
      const res = await fetch("/api/tasks/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() }),
      });
      if (res.ok) {
        const newTask = await res.json() as ManualTask;
        setManualTasks((prev) => [newTask, ...prev]);
        setNewTaskTitle("");
        toast.success("タスクを追加しました。");
      } else {
        toast.error("タスクの追加に失敗しました。");
      }
    } catch {
      toast.error("通信エラーが発生しました。");
    } finally {
      setIsAddingTask(false);
    }
  };

  const handleToggleManualTask = async (taskId: string, isDone: boolean) => {
    if (loadingTaskIds.has(taskId)) return;
    const prevTask = manualTasks.find((t) => t.id === taskId);
    const prevCompletedAt = prevTask?.completedAt;
    const newCompletedAt = isDone ? null : new Date().toISOString();
    setManualTasks((prev) =>
      prev.map((t) => t.id === taskId ? { ...t, completedAt: newCompletedAt } : t)
    );
    setLoadingTaskIds((prev) => new Set(prev).add(taskId));
    try {
      const res = await fetch(`/api/tasks/manual/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completedAt: newCompletedAt }),
      });
      if (!res.ok) {
        setManualTasks((prev) =>
          prev.map((t) => t.id === taskId ? { ...t, completedAt: prevCompletedAt } : t)
        );
        toast.error("タスクの更新に失敗しました。");
      }
    } catch {
      setManualTasks((prev) =>
        prev.map((t) => t.id === taskId ? { ...t, completedAt: prevCompletedAt } : t)
      );
      toast.error("通信エラーが発生しました。");
    } finally {
      setLoadingTaskIds((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
    }
  };

  const handleOpenEditModal = (task: ManualTask) => {
    setEditingManualTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditDeadline(task.deadline ? new Date(task.deadline).toISOString().split("T")[0] : "");
    setEditPriority(task.priority);
  };

  const handleSaveEditManualTask = async () => {
    if (!editingManualTask) return;
    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/tasks/manual/${editingManualTask.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDescription.trim() || null,
          deadline: editDeadline || null,
          priority: editPriority,
        }),
      });
      if (res.ok) {
        const updated = await res.json() as ManualTask;
        setManualTasks((prev) => prev.map((t) => t.id === updated.id ? updated : t));
        setEditingManualTask(null);
        toast.success("タスクを更新しました。");
      } else {
        toast.error("タスクの更新に失敗しました。");
      }
    } catch {
      toast.error("通信エラーが発生しました。");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteManualTask = async (taskId: string) => {
    if (!window.confirm("本当に削除しますか？")) return;
    try {
      const res = await fetch(`/api/tasks/manual/${taskId}`, { method: "DELETE" });
      if (res.ok) {
        setManualTasks((prev) => prev.filter((t) => t.id !== taskId));
        setEditingManualTask(null);
        toast.success("タスクを削除しました。");
      } else {
        toast.error("タスクの削除に失敗しました。");
      }
    } catch {
      toast.error("通信エラーが発生しました。");
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const [emailsRes, calendarRes] = await Promise.all([
        fetch("/api/sync/emails", { method: "POST" }),
        fetch("/api/sync/calendar", { method: "POST" }),
      ]);
      if (emailsRes.ok && calendarRes.ok) {
        toast.success("同期が完了しました。");
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSyncing(false);
    }
  };

  const processChat = async (messages: ChatMessage[]) => {
    setIsChatting(true);
    setChatMessages([...messages, { role: "assistant", content: "" }]);

    abortControllerRef.current = new AbortController();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
        signal: abortControllerRef.current.signal,
      });

      if (!res.ok || !res.body) {
        setChatMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "assistant", content: "エラーが発生しました。もう一度お試しください。" };
          return updated;
        });
        return;
      }

      const reloadNeeded = res.headers.get("X-Reload-Needed") === "true";
      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        setChatMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          updated[updated.length - 1] = { role: "assistant", content: (last.content || "") + chunk };
          return updated;
        });

        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
      }

      if (reloadNeeded) {
        setTimeout(() => window.location.reload(), 1500);
      }
    } catch (err: any) {
      if (err.name === "AbortError") {
        console.log("Chat aborted by user.");
      } else {
        console.error("Chat error:", err);
        setChatMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: "assistant", content: "通信エラーが発生しました。" };
          return updated;
        });
      }
    } finally {
      setIsChatting(false);
    }
  };

  const handleChatSubmit = async (text: string) => {
    const newMessages: ChatMessage[] = [...chatMessages, { role: "user", content: text }];
    await processChat(newMessages);
  };

  const handleStopChat = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleEditMessage = (i: number, content: string) => {
    setEditingIndex(i);
    setEditingText(content);
  };

  const handleCancelEdit = () => {
    setEditingIndex(null);
    setEditingText("");
  };

  const handleSaveEdit = async (i: number) => {
    const trimmed = editingText.trim();
    if (!trimmed || isChatting) return;

    const truncated: ChatMessage[] = [...chatMessages.slice(0, i), { role: "user", content: trimmed }];
    setEditingIndex(null);
    setEditingText("");
    await processChat(truncated);
  };

  const handleProposalAction = async (proposalId: string, action: "approve" | "reject") => {
    setProcessingIds((prev) => new Set(prev).add(proposalId));
    try {
      const res = await fetch("/api/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId, action }),
      });

      if (res.ok) {
        setProposals((prev) => prev.filter((p) => p.id !== proposalId));
      } else {
        const err = await res.json();
        console.error("Action failed:", err);
      }
    } catch (e) {
      console.error("Action request error:", e);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(proposalId);
        return next;
      });
    }
  };

  const getProposalIcon = (type: ProposalType) => {
    switch (type) {
      case "REGISTER_CALENDAR": return "calendar_today";
      case "EMAIL_REPLY": return "reply";
      case "CREATE_TASK": return "task_alt";
    }
  };

  const getProposalLabel = (type: ProposalType) => {
    switch (type) {
      case "REGISTER_CALENDAR": return "カレンダー登録";
      case "EMAIL_REPLY": return "返信ドラフト";
      case "CREATE_TASK": return "タスク作成";
    }
  };

  const getProposalDescription = (proposal: Proposal): string => {
    const d = proposal.data;
    if (proposal.type === "REGISTER_CALENDAR") {
      const title = d.title as string;
      const startTime = d.startTime as string;
      try {
        const date = new Date(startTime).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
        return `「${title}」を ${date} に登録しますか？`;
      } catch {
        return `「${title}」をカレンダーに登録しますか？`;
      }
    }
    if (proposal.type === "EMAIL_REPLY") {
      const subject = (d.emailSubject as string) ?? (d.subject as string);
      const preview = ((d.replyBody as string) ?? "").substring(0, 60);
      return `「${subject}」への返信案: ${preview}…`;
    }
    return JSON.stringify(d).substring(0, 80);
  };

  // 緊急メール: HIGH または UNREAD
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const urgentEmails = emails.filter((e: any) => e.priority === "HIGH" || e.status === "UNREAD");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pendingTasks = tasks.filter((t: any) => t.status !== "DONE");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const highEmailCount = urgentEmails.filter((e: any) => e.priority === "HIGH").length;

  const pendingManualCount = manualTasks.filter((t) => !t.completedAt).length;
  const pendingNotionCount = notionTasks.filter((t) => t.status !== "DONE").length;
  const totalPendingCount = pendingTasks.length + pendingManualCount + pendingNotionCount;

  const combinedTasks: CombinedTask[] = [
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ...tasks.map((t: any) => ({ ...t, _source: "gmail" as const })),
    ...manualTasks.map((t) => ({
      _source: "manual" as const,
      id: t.id,
      title: t.title,
      deadline: t.deadline,
      createdAt: t.createdAt,
      status: t.completedAt ? "DONE" : "TODO",
      description: t.description,
      priority: t.priority,
      completedAt: t.completedAt,
    })),
    ...notionTasks,
  ].sort(
    (a, b) =>
      new Date(b.createdAt as string).getTime() -
      new Date(a.createdAt as string).getTime()
  );

  return (
    <>
      {/* TopAppBar */}
      <header className="fixed top-0 w-full z-50 bg-[#131313]/80 backdrop-blur-md border-b border-white/10 shadow-2xl shadow-black/40 flex justify-between items-center px-6 md:px-8 h-16">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
            <span className="text-on-primary font-black text-xs tracking-tighter">V</span>
          </div>
          <h1 className="text-xl font-bold tracking-tighter text-[#B8C3FF]">VER</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-widest font-bold text-primary">経営者モード</span>
          </div>
          <div
            className="w-10 h-10 rounded-full border border-white/10 overflow-hidden scale-95 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center bg-white/10"
            onClick={() => setShowSettings(true)}
            title="設定"
          >
            <span className="material-symbols-outlined text-sm">settings</span>
          </div>
          <div
            className="w-10 h-10 rounded-full border border-white/10 overflow-hidden scale-95 hover:opacity-80 transition-opacity cursor-pointer flex items-center justify-center bg-white/10"
            onClick={() => signOut()}
            title="Logout"
          >
            <span className="material-symbols-outlined text-sm">logout</span>
          </div>
        </div>
      </header>

      <main className="pt-20 px-4 md:px-6 max-w-7xl mx-auto pb-24 space-y-6">

        {/* ── Hero ── */}
        <section className="pt-4 pb-2">
          <p className="text-[10px] uppercase tracking-widest text-primary font-bold mb-1">COO Dashboard</p>
          <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight leading-tight">
            {getGreeting()}。<br className="md:hidden" />
            <span className="text-[#B8C3FF]">本日の業務状況を整理しました。</span>
          </h2>
          <p className="text-xs text-on-surface-variant mt-2">
            緊急メール {urgentEmails.length} 件 ・ 未完了タスク {totalPendingCount} 件 ・ 提案 {proposals.length} 件
          </p>
        </section>

        {/* ── AI Chat ── */}
        <section className="relative space-y-3">
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-primary/10 blur-[60px] rounded-full pointer-events-none"></div>

          {chatMessages.length > 0 && (
            <div
              ref={chatContainerRef}
              className="glass rounded-2xl p-4 space-y-3 max-h-72 overflow-y-auto shadow-inner"
            >
              {chatMessages.map((msg, i) => (
                <MemoizedChatMessage
                  key={i}
                  msg={msg}
                  i={i}
                  editingIndex={editingIndex}
                  editingText={editingText}
                  isChatting={isChatting}
                  onEditMessage={handleEditMessage}
                  onCancelEdit={handleCancelEdit}
                  onSaveEdit={handleSaveEdit}
                  onEditingTextChange={setEditingText}
                />
              ))}
              <div ref={chatEndRef} />
            </div>
          )}

          <ChatInputForm
            isChatting={isChatting}
            isSyncing={isSyncing}
            hasMessages={chatMessages.length > 0}
            onSync={handleSync}
            onClearChat={handleClearChat}
            onSubmit={handleChatSubmit}
            onStop={handleStopChat}
          />
        </section>

        {/* ── 2-Column COO Layout ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* LEFT: AIサマリーカード + 緊急メール */}
          <section className="space-y-4">

            {/* AIサマリーカード */}
            <div className="glass rounded-2xl p-4 border-l-2 border-l-primary/60 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center flex-shrink-0">
                  <span className="text-on-primary font-black text-[9px]">V</span>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary">AIサマリー</span>
              </div>
              <p className="text-sm font-medium text-on-surface leading-relaxed">
                {getGreeting()}。
                {highEmailCount > 0
                  ? `本日はHIGHのメールが${highEmailCount}件あります。`
                  : "現在、緊急度の高いメールはありません。"}
                {pendingTasks.length > 0
                  ? ` 未完了タスクが${pendingTasks.length}件残っています。`
                  : " 未完了タスクはありません。"}
                {proposals.length > 0 ? ` AIからの提案が${proposals.length}件あります。` : ""}
              </p>
            </div>

            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#ffdad6] text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>priority_high</span>
                <h2 className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">緊急・未読メール</h2>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-error-container/30 text-[#ffdad6]">{urgentEmails.length} 件</span>
            </div>

            <div className="space-y-3">
              {urgentEmails.length === 0 && (
                <div className="glass rounded-2xl p-6 text-center text-sm text-on-surface-variant">
                  <span className="material-symbols-outlined text-2xl text-primary/40 block mb-2">mark_email_read</span>
                  緊急メールはありません
                </div>
              )}
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {urgentEmails.map((email: any) => (
                <div key={email.id} className="glass rounded-2xl p-4 space-y-3 hover:bg-white/[0.06] transition-all duration-300 border-l-2 border-l-error/60">
                  <div className="flex justify-between items-start gap-2">
                    <div className="space-y-0.5 min-w-0 overflow-hidden flex-1">
                      <p className="text-[10px] uppercase tracking-widest text-on-surface-variant/60 font-medium truncate">{email.sender}</p>
                      <h3 className="text-sm font-semibold text-on-surface truncate">{email.subject}</h3>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      {email.priority === "HIGH" && (
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-error-container text-[#ffdad6] font-bold uppercase tracking-tighter">緊急</span>
                      )}
                      {email.status === "UNREAD" && (
                        <span className="w-2 h-2 rounded-full bg-primary"></span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-2">
                    {email.summary || email.snippet}
                  </p>
                  {/* AI判断理由バッジ */}
                  {email.priorityReason && (
                    <div className="flex items-start gap-1.5 bg-primary/5 border border-primary/15 rounded-xl px-3 py-2">
                      <span className="material-symbols-outlined text-primary/70 text-[12px] mt-0.5 flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
                      <p className="text-[10px] text-primary/80 leading-relaxed">
                        <span className="font-bold">AIの判断理由: </span>{email.priorityReason}
                      </p>
                    </div>
                  )}
                </div>
              ))}
              {/* 全メール（緊急以外）の件数表示 */}
              {emails.length > urgentEmails.length && (
                <p className="text-[10px] text-center text-on-surface-variant/50 px-2">
                  他 {emails.length - urgentEmails.length} 件のメールがあります
                </p>
              )}
            </div>
          </section>

          {/* RIGHT: スケジュール + タスク */}
          <section className="space-y-5">

            {/* カレンダー */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 px-1">
                <span className="material-symbols-outlined text-secondary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>calendar_month</span>
                <h2 className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">本日のスケジュール</h2>
              </div>
              {calendarDrafts.length === 0 ? (
                <div className="glass rounded-2xl p-4 text-center text-xs text-on-surface-variant/60">予定はありません</div>
              ) : (
                <div className="space-y-2">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {calendarDrafts.map((draft: any) => (
                    <div key={draft.id} className="glass rounded-xl p-3 flex items-center gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-secondary/10 flex flex-col items-center justify-center">
                        <span className="text-[9px] text-secondary font-bold uppercase">{new Date(draft.startTime).toLocaleString("ja-JP", { month: "short", day: "numeric" })}</span>
                        <span className="text-[10px] text-secondary font-black">{new Date(draft.startTime).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-on-surface truncate">{draft.title}</p>
                        {draft.attendees && <p className="text-[10px] text-on-surface-variant truncate">{draft.attendees}</p>}
                      </div>
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${draft.status === "REGISTERED" ? "bg-secondary/20 text-secondary" : "bg-white/10 text-on-surface-variant"}`}>
                        {draft.status === "REGISTERED" ? "登録済" : "提案"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* タスク */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>task_alt</span>
                  <h2 className="text-sm font-bold uppercase tracking-widest text-on-surface-variant">重要タスク</h2>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary/10 text-primary">{totalPendingCount} 件</span>
              </div>

              {/* 手動タスク追加インライン入力 */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:border-primary/50 transition-colors"
                  placeholder="タスクを追加..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddManualTask(newTaskTitle);
                  }}
                  disabled={isAddingTask}
                />
                <button
                  onClick={() => handleAddManualTask(newTaskTitle)}
                  disabled={isAddingTask || !newTaskTitle.trim()}
                  className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center hover:bg-primary/30 active:scale-95 transition-all disabled:opacity-40"
                  title="タスクを追加"
                >
                  <span className="material-symbols-outlined text-primary" style={{ fontSize: "16px" }}>add</span>
                </button>
              </div>

              <div className="space-y-2">
                {combinedTasks.length === 0 ? (
                  <div className="glass rounded-2xl p-4 text-center text-xs text-on-surface-variant/60">タスクはありません</div>
                ) : (
                  combinedTasks.map((task) => {
                    const isDone = task.status === "DONE";
                    const isManual = task._source === "manual";
                    const isNotion = task._source === "notion";
                    return (
                      <div key={`${task._source}-${task.id}`} className={`glass rounded-xl p-3 transition-all duration-200 ${isDone ? "opacity-40" : "hover:bg-white/[0.06]"}`}>
                        <div className="flex items-start gap-3">
                          {isNotion ? (
                            <div className={`w-5 h-5 flex-shrink-0 mt-0.5 rounded-md border-2 flex items-center justify-center ${isDone ? "border-primary bg-primary/20" : "border-outline-variant opacity-50"}`}>
                              {isDone && <span className="material-symbols-outlined text-primary" style={{ fontSize: "12px", fontVariationSettings: "'FILL' 1" }}>check</span>}
                            </div>
                          ) : (
                            <div
                              className={`w-5 h-5 flex-shrink-0 mt-0.5 rounded-md border-2 flex items-center justify-center transition-colors cursor-pointer ${isDone ? "border-primary bg-primary/20" : "border-outline-variant hover:border-primary"} ${loadingTaskIds.has(task.id) ? "opacity-50 pointer-events-none" : ""}`}
                              onClick={() =>
                                isManual
                                  ? handleToggleManualTask(task.id, isDone)
                                  : handleToggleTask(task.id, task.status ?? "TODO")
                              }
                            >
                              {isDone && <span className="material-symbols-outlined text-primary" style={{ fontSize: "12px", fontVariationSettings: "'FILL' 1" }}>check</span>}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                                <h4 className={`text-sm font-medium text-on-surface ${isDone ? "line-through" : ""} truncate`}>{task.title}</h4>
                                <span className={`flex-shrink-0 text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-tight ${isManual ? "bg-secondary/15 text-secondary" : isNotion ? "bg-white/10 text-on-surface-variant" : "bg-primary/15 text-primary"}`}>
                                  {isManual ? "手動" : isNotion ? "Notion" : "Gmail"}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                {isManual && (
                                  <button
                                    onClick={() => {
                                      const mt = manualTasks.find((t) => t.id === task.id);
                                      if (mt) handleOpenEditModal(mt);
                                    }}
                                    className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
                                    title="編集"
                                  >
                                    <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "13px" }}>edit</span>
                                  </button>
                                )}
                                {!isManual && !isNotion && isDone && (
                                  <button onClick={() => handleDeleteTask(task.id)} className="w-6 h-6 rounded-md flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all">
                                    <span className="material-symbols-outlined text-on-surface-variant" style={{ fontSize: "13px" }}>delete</span>
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-[10px] text-on-surface-variant">{task.deadline ? new Date(task.deadline as string).toLocaleDateString("ja-JP") : "期限なし"}</p>
                            {/* AI抽出理由 (Gmailタスクのみ) */}
                            {task.extractedReason && !isDone && (
                              <div className="mt-1.5 flex items-start gap-1 bg-secondary/5 border border-secondary/15 rounded-lg px-2 py-1">
                                <span className="material-symbols-outlined text-secondary/70 text-[11px] mt-0.5 flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
                                <p className="text-[10px] text-secondary/80 leading-relaxed">{task.extractedReason}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        </div>

        {/* ── AI Proposals ── */}
        {proposals.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 px-1">
              <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
              <h2 className="text-sm font-bold uppercase tracking-widest text-on-surface">AIからの提案</h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-secondary/10 text-secondary">{proposals.length} 件</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {proposals.map((proposal) => {
                const isProcessing = processingIds.has(proposal.id);
                return (
                  <div key={proposal.id} className="glass rounded-2xl overflow-hidden border-t-2 border-secondary">
                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-secondary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>{getProposalIcon(proposal.type)}</span>
                          <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">{getProposalLabel(proposal.type)}</span>
                        </div>
                        {proposal.sourceEmail && (
                          <span className="text-[10px] text-on-surface-variant opacity-60 line-clamp-1 max-w-[120px]">{proposal.sourceEmail.sender}</span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-on-surface leading-relaxed break-words">{getProposalDescription(proposal)}</p>
                      {proposal.type === "EMAIL_REPLY" && proposal.data.replyBody && (
                        <div className="bg-white/5 rounded-xl p-3 text-xs text-on-surface-variant leading-relaxed max-h-20 overflow-y-auto">
                          {proposal.data.replyBody as string}
                        </div>
                      )}
                      <div className="flex gap-2 pt-1">
                        <button onClick={() => handleProposalAction(proposal.id, "approve")} disabled={isProcessing} className="flex-1 h-10 rounded-xl bg-gradient-to-r from-primary to-secondary text-[#002388] font-bold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50">
                          {isProcessing ? "処理中..." : "承認する"}
                        </button>
                        <button onClick={() => handleProposalAction(proposal.id, "reject")} disabled={isProcessing} className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all disabled:opacity-50" title="却下">
                          <span className="material-symbols-outlined text-on-surface-variant text-sm">close</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ── 提案なし初期画面 ── */}
        {proposals.length === 0 && (
          <section>
            <div className="glass rounded-2xl overflow-hidden border-t-2 border-primary">
              <div className="p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-sm">chat</span>
                  <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-widest">
                    {emails.length > 0 ? "提案なし" : "初期設定"}
                  </span>
                </div>
                <p className="text-sm font-medium text-on-surface">
                  {emails.length > 0
                    ? "処理待ちのAI提案はありません。Gmailを同期すると新しい提案が生成されます。"
                    : "VERへようこそ。上のチャット欄でVERに話しかけるか、同期ボタンでGmailを取得してください。"}
                </p>
                <button onClick={handleSync} disabled={isSyncing} className="h-11 px-6 rounded-xl bg-gradient-to-r from-primary to-secondary text-[#002388] font-bold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50">
                  {isSyncing ? "同期中..." : "今すぐ同期する"}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ── アクションログ (ページ下部) ── */}
        <section className="space-y-3 pt-2">
          <div className="flex items-center gap-2 px-1">
            <span className="material-symbols-outlined text-on-surface-variant text-sm">receipt_long</span>
            <h2 className="text-xs font-bold uppercase tracking-widest text-on-surface-variant">AIシステムログ</h2>
          </div>
          <div className="flex gap-3 overflow-x-auto py-1 scroll-smooth scrollbar-hide">
            {isSyncing && (
              <div className="flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></div>
                <span className="text-[10px] uppercase tracking-widest text-on-surface-variant font-medium">同期中...</span>
              </div>
            )}
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {logs.map((log: any) => (
              <div key={log.id} className="flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/5 opacity-80">
                <span className="w-1.5 h-1.5 rounded-full bg-[#B8C3FF]/50 flex-shrink-0"></span>
                <span className="text-[10px] tracking-widest text-[#B8C3FF] font-medium whitespace-nowrap">{log.action}</span>
                <span className="text-[10px] text-on-surface-variant/60 whitespace-nowrap hidden sm:block">{log.description?.slice(0, 40)}</span>
              </div>
            ))}
            {logs.length === 0 && !isSyncing && (
              <div className="flex-shrink-0 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/5 opacity-60">
                <span className="text-[10px] uppercase tracking-widest text-on-surface-variant font-medium">ログなし</span>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Ambient Glows */}
      <div className="fixed bottom-40 right-[-10%] w-64 h-64 bg-secondary/5 blur-[120px] rounded-full -z-10 pointer-events-none"></div>
      <div className="fixed top-20 left-[-5%] w-48 h-48 bg-primary/5 blur-[100px] rounded-full -z-10 pointer-events-none"></div>

      {/* Manual Task Edit Modal */}
      {editingManualTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setEditingManualTask(null)}>
          <div className="glass rounded-3xl p-6 w-full max-w-md space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-on-surface tracking-tight">タスクを編集</h2>
              <button onClick={() => setEditingManualTask(null)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 transition-colors">
                <span className="material-symbols-outlined text-on-surface-variant text-sm">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/60 block mb-1">タイトル</label>
                <input
                  type="text"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary/50 transition-colors"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/60 block mb-1">詳細</label>
                <textarea
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary/50 transition-colors resize-none h-20"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="詳細を入力..."
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/60 block mb-1">期限</label>
                  <input
                    type="date"
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary/50 transition-colors"
                    value={editDeadline}
                    onChange={(e) => setEditDeadline(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase tracking-widest text-on-surface-variant/60 block mb-1">優先度</label>
                  <select
                    className="w-full bg-[#131313] border border-white/10 rounded-xl px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary/50 transition-colors"
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as "HIGH" | "MEDIUM" | "LOW")}
                  >
                    <option value="HIGH">高</option>
                    <option value="MEDIUM">中</option>
                    <option value="LOW">低</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => handleDeleteManualTask(editingManualTask.id)}
                className="h-11 px-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm font-medium hover:bg-red-500/20 transition-colors"
              >
                削除
              </button>
              <button
                onClick={() => setEditingManualTask(null)}
                className="flex-1 h-11 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant font-medium text-sm hover:bg-white/10 transition-colors"
              >
                キャンセル
              </button>
              <button
                onClick={handleSaveEditManualTask}
                disabled={isSavingEdit || !editTitle.trim()}
                className="flex-1 h-11 rounded-xl bg-gradient-to-r from-primary to-secondary text-[#002388] font-bold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
              >
                {isSavingEdit ? "保存中..." : "保存する"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowSettings(false)}>
          <div className="glass rounded-3xl p-8 w-full max-w-md space-y-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-on-surface tracking-tight">VER 設定</h2>
              <button onClick={() => setShowSettings(false)} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/10 transition-colors">
                <span className="material-symbols-outlined text-on-surface-variant text-sm">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">自律型秘書機能</p>
              <div className="flex items-center justify-between bg-white/5 rounded-2xl px-4 py-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-on-surface">カレンダー自動登録</p>
                  <p className="text-[10px] text-on-surface-variant">高優先度メールの予定を自動でGoogle Calendarに登録</p>
                </div>
                <button onClick={() => handleToggleAutoCalendar(!autoCalendarEnabled)} className={`relative w-12 h-6 rounded-full transition-colors duration-200 focus:outline-none ${autoCalendarEnabled ? "bg-primary" : "bg-white/20"}`}>
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${autoCalendarEnabled ? "translate-x-6" : "translate-x-0"}`} />
                </button>
              </div>
              <div className="flex items-center justify-between bg-white/5 rounded-2xl px-4 py-3">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-on-surface">プッシュ通知</p>
                  <p className="text-[10px] text-on-surface-variant">新しい提案や重要メールをブラウザ通知で受け取る</p>
                </div>
                <button onClick={() => handleTogglePush(!pushEnabled)} className={`relative w-12 h-6 rounded-full transition-colors duration-200 focus:outline-none ${pushEnabled ? "bg-primary" : "bg-white/20"}`}>
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${pushEnabled ? "translate-x-6" : "translate-x-0"}`} />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">AIへの追加指示</p>
              <p className="text-xs text-on-surface-variant leading-relaxed">VERの振る舞いや返答スタイルに関する追加の指示を入力してください。空白にするとデフォルトの動作になります。</p>
              <textarea
                className="w-full h-28 bg-white/5 border border-white/10 rounded-2xl p-4 text-sm text-on-surface placeholder:text-on-surface-variant/40 resize-none focus:outline-none focus:border-primary/50 transition-colors"
                placeholder="例：返答は必ず3行以内にまとめてください。常にタスクの優先度を最初に確認してください。"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
              />
            </div>

            <div className="space-y-3 pt-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-red-400">データ管理</p>
              {confirmDeleteType === "data" ? (
                <div className="bg-red-500/10 p-4 rounded-xl border border-red-500/20 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <p className="text-xs text-red-200">すべてのデータが削除されます。本当によろしいですか？</p>
                  <div className="flex gap-3">
                    <button onClick={() => setConfirmDeleteType(null)} className="flex-1 h-10 rounded-xl bg-white/5 text-xs text-on-surface-variant hover:bg-white/10">キャンセル</button>
                    <button onClick={() => { setConfirmDeleteType(null); handleDeleteData(); }} className="flex-1 h-10 rounded-xl bg-red-500/20 text-xs text-red-300 font-bold hover:bg-red-500/30">実行する</button>
                  </div>
                </div>
              ) : confirmDeleteType === "account" ? (
                <div className="bg-red-500/10 p-4 rounded-xl border border-red-500/20 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <p className="text-xs text-red-200">Google連携も解除され復元できません。本当によろしいですか？</p>
                  <div className="flex gap-3">
                    <button onClick={() => setConfirmDeleteType(null)} className="flex-1 h-10 rounded-xl bg-white/5 text-xs text-on-surface-variant hover:bg-white/10">キャンセル</button>
                    <button onClick={() => { setConfirmDeleteType(null); handleDeleteAccount(); }} className="flex-1 h-10 rounded-xl bg-red-500/20 text-xs text-red-300 font-bold hover:bg-red-500/30">実行する</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-3">
                  <button 
                    onClick={() => setConfirmDeleteType("data")} 
                    disabled={isDeletingData || isDeletingAccount}
                    className="flex-1 h-10 rounded-xl bg-white/5 border border-white/10 text-on-surface font-medium text-xs hover:bg-white/10 transition-colors disabled:opacity-50"
                  >
                    {isDeletingData ? "削除中..." : "データの初期化"}
                  </button>
                  <button 
                    onClick={() => setConfirmDeleteType("account")} 
                    disabled={isDeletingData || isDeletingAccount}
                    className="flex-1 h-10 rounded-xl bg-red-500/20 border border-red-500/30 text-red-300 font-bold text-xs hover:bg-red-500/30 transition-colors disabled:opacity-50"
                  >
                    {isDeletingAccount ? "削除中..." : "退会"}
                  </button>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowSettings(false)} className="flex-1 h-12 rounded-xl bg-white/5 border border-white/10 text-on-surface-variant font-medium text-sm hover:bg-white/10 transition-colors">キャンセル</button>
              <button onClick={handleSavePrompt} disabled={isSavingPrompt} className="flex-1 h-12 rounded-xl bg-gradient-to-r from-primary to-secondary text-[#002388] font-bold text-sm hover:opacity-90 active:scale-95 transition-all disabled:opacity-50">
                {isSavingPrompt ? "保存中..." : "保存する"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
