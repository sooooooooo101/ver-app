export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-[#131313] text-[#c4c5d9] py-16 px-6 font-sans">
      <div className="max-w-3xl mx-auto glass rounded-3xl p-8 md:p-12 space-y-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-primary)]/10 blur-[80px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/10 blur-[80px] rounded-full pointer-events-none"></div>

        <div className="relative z-10 space-y-12">
          <div className="space-y-4">
            <h1 className="text-3xl font-black text-white tracking-tight leading-tight">
              プライバシーポリシー<br />
              <span className="text-xl font-bold text-on-surface-variant">Privacy Policy for VER COO</span>
            </h1>
            <p className="text-sm">最終更新日: 2026年4月</p>
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">1. はじめに</h2>
            <p className="leading-relaxed text-sm">
              VER（以下「本アプリ」）は、ユーザーの皆様の大切な個人情報およびビジネスデータを保護することをお約束します。本プライバシーポリシーでは、本アプリがGoogleアカウントからどのような情報を取得し、どのように利用するかを説明します。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">2. 取得する情報</h2>
            <p className="leading-relaxed text-sm">
              本アプリは、ユーザーの事前の同意を得た上で、以下のGoogleのAPIを通じて情報を取得します。
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li><strong>Gmail データ (gmail.readonly):</strong> 新着メールの件名、送信者、および本文。</li>
              <li><strong>Google カレンダー データ (calendar):</strong> 予定の読み取りおよび自動登録のための書き込み権限。</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">3. 情報の利用目的</h2>
            <p className="leading-relaxed text-sm">
              取得したデータは、以下の目的でのみ使用されます。
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li>AI（自律型秘書）によるメールの要約と重要度の判定。</li>
              <li>メール内容に基づく、タスクおよびカレンダー予定の自動提案・登録。</li>
              <li>ユーザーに代わる返信文（ドラフト）の作成。</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">4. サードパーティへのデータ送信（AI解析について）</h2>
            <p className="leading-relaxed text-sm">
              本アプリは、取得したメール本文を要約・解析するため、<strong>NVIDIA提携のAIモデル（API）</strong>へ一時的にデータを送信します。
            </p>
            <div className="bg-error-container/20 border border-error/30 rounded-xl p-4 mt-2">
              <p className="text-xs text-[#ffdad6] font-bold">重要: 安全性の保証</p>
              <p className="text-xs mt-1">送信されたデータはAIの応答を生成するためだけに利用され、サードパーティ（NVIDIA等）のAIの学習データとして保存・利用されることはありません。解析完了後、データは速やかに破棄されます。</p>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">5. データの保護と管理</h2>
            <p className="leading-relaxed text-sm">
              データを保存するデータベースは厳重にアクセス制限されており、ユーザー単位（セッション単位）で完全に分離されています。他のユーザーがあなたのメールやカレンダー情報にアクセスすることは物理的に不可能です。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">6. ユーザーの権利（権限の取り消し）</h2>
            <p className="leading-relaxed text-sm">
              ユーザーは本アプリによるGoogleアカウントへのアクセス権限を、ご自身のGoogleアカウント設定ページ（「アクセスを許可したサードパーティアプリ」）からいつでも取り消す（連携を解除する）ことができます。
            </p>
          </section>
          
          <div className="pt-8 text-center">
            <a href="/" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 transition-colors text-sm font-bold text-white">
              <span className="material-symbols-outlined text-sm">arrow_back</span>
              ログイン画面へ戻る
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
