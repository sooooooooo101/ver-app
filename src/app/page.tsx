import { auth, signIn } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardClient } from "@/components/Dashboard/DashboardClient";

export default async function Page() {
  const session = await auth();

  if (!session?.user) {
    return (
      <div className="min-h-screen bg-[#131313] text-white font-sans">
        {/* Hero Section */}
        <section className="relative flex flex-col items-center justify-center min-h-screen px-6 py-24 text-center overflow-hidden">
          <div className="absolute -top-32 -right-32 w-96 h-96 bg-[var(--color-primary)]/15 blur-[100px] rounded-full pointer-events-none"></div>
          <div className="absolute -bottom-32 -left-32 w-96 h-96 bg-secondary/10 blur-[100px] rounded-full pointer-events-none"></div>

          <div className="relative z-10 max-w-2xl mx-auto space-y-8">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[#b8c3ff] to-[#d8b9ff] flex items-center justify-center mx-auto shadow-2xl shadow-[#b8c3ff]/20">
              <span className="text-[#002388] font-black text-3xl tracking-tighter">V</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
                VER COO
                <span className="block text-2xl md:text-3xl font-bold text-[#b8c3ff] mt-2">
                  あなた専属の自律型AI秘書
                </span>
              </h1>
              <p className="text-[#c4c5d9] text-lg md:text-xl leading-relaxed">
                受信トレイの整理からカレンダー登録まで、<br className="hidden md:block" />
                業務のコアを全自動化。
              </p>
            </div>

            <form
              action={async () => {
                "use server";
                await signIn("google");
              }}
            >
              <button
                className="mx-auto bg-white text-black font-bold rounded-2xl h-14 px-10 hover:bg-white/90 transition-colors flex items-center justify-center gap-3 shadow-2xl shadow-white/10 active:scale-95 duration-200 text-base"
                type="submit"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Google でログイン
              </button>
            </form>
          </div>
        </section>

        {/* Features Section */}
        <section className="px-6 py-24 max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-black text-center mb-16 tracking-tight">
            VER COO ができること
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="glass rounded-2xl p-8 space-y-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--color-primary)]/10 blur-[40px] rounded-full pointer-events-none"></div>
              <div className="w-12 h-12 rounded-xl bg-[#b8c3ff]/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-[#b8c3ff]">mark_email_read</span>
              </div>
              <h3 className="text-lg font-bold text-white">メールのAI要約・優先度付け</h3>
              <p className="text-[#c4c5d9] text-sm leading-relaxed">
                受信トレイを自動スキャンし、重要なメールをAIが要約・優先順位付け。見落としゼロの受信ボックスを実現します。
              </p>
            </div>

            <div className="glass rounded-2xl p-8 space-y-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-secondary/10 blur-[40px] rounded-full pointer-events-none"></div>
              <div className="w-12 h-12 rounded-xl bg-[#d8b9ff]/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-[#d8b9ff]">calendar_add_on</span>
              </div>
              <h3 className="text-lg font-bold text-white">カレンダーへの予定自動登録</h3>
              <p className="text-[#c4c5d9] text-sm leading-relaxed">
                メール内の日時・場所情報を検出し、Google カレンダーへ自動で予定を登録。スケジュール管理の手間を完全に排除します。
              </p>
            </div>

            <div className="glass rounded-2xl p-8 space-y-4 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--color-primary)]/10 blur-[40px] rounded-full pointer-events-none"></div>
              <div className="w-12 h-12 rounded-xl bg-[#b8c3ff]/20 flex items-center justify-center">
                <span className="material-symbols-outlined text-[#b8c3ff]">notifications_active</span>
              </div>
              <h3 className="text-lg font-bold text-white">重要メールのプッシュ通知</h3>
              <p className="text-[#c4c5d9] text-sm leading-relaxed">
                新しい提案や重要メールをリアルタイムでプッシュ通知。見逃してはならない情報を即座にキャッチします。
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-white/10 py-10 px-6 text-center text-[#c4c5d9]">
          <p className="text-sm mb-4">© 2026 VER. All rights reserved.</p>
          <div className="flex items-center justify-center gap-6 text-xs">
            <a href="/privacy" className="hover:text-white transition-colors underline underline-offset-4">
              プライバシーポリシー
            </a>
            <a href="/terms" className="hover:text-white transition-colors underline underline-offset-4">
              利用規約
            </a>
          </div>
        </footer>
      </div>
    );
  }

  // ユーザーのデータを取得
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { customPrompt: true, autoCalendarEnabled: true, pushEnabled: true },
  });

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);

  const [emails, tasks, logs, proposals, calendarDrafts] = await Promise.all([
    prisma.emailItem.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.taskItem.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.actionLog.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.actionProposal.findMany({
      where: { userId: session.user.id, status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { sourceEmail: { select: { subject: true, sender: true } } },
    }),
    prisma.calendarDraft.findMany({
      where: {
        userId: session.user.id,
        startTime: { gte: todayStart, lte: todayEnd },
      },
      orderBy: { startTime: "asc" },
      take: 10,
    }),
  ]);

  return (
    <DashboardClient
      initialEmails={emails}
      initialTasks={tasks}
      initialLogs={logs}
      initialProposals={proposals}
      initialCalendarDrafts={calendarDrafts}
      initialCustomPrompt={user?.customPrompt ?? ""}
      initialAutoCalendarEnabled={user?.autoCalendarEnabled ?? false}
      initialPushEnabled={user?.pushEnabled ?? false}
    />
  );
}
