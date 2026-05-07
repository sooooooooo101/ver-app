export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-[#131313] text-[#c4c5d9] py-16 px-6 font-sans">
      <div className="max-w-3xl mx-auto glass rounded-3xl p-8 md:p-12 space-y-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-primary)]/10 blur-[80px] rounded-full pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/10 blur-[80px] rounded-full pointer-events-none"></div>

        <div className="relative z-10 space-y-12">
          <div className="space-y-4">
            <h1 className="text-3xl font-black text-white tracking-tight leading-tight">
              利用規約<br />
              <span className="text-xl font-bold text-on-surface-variant">Terms of Service for VER COO</span>
            </h1>
            <p className="text-sm">最終更新日: 2026年4月</p>
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">1. 本規約の適用</h2>
            <p className="leading-relaxed text-sm">
              本利用規約（以下「本規約」）は、VER（以下「本アプリ」）を利用するすべてのユーザーに適用されます。本アプリを利用することで、ユーザーは本規約に同意したものとみなします。本規約に同意いただけない場合は、本アプリのご利用をお控えください。
            </p>
            <p className="leading-relaxed text-sm">
              本アプリは、Googleアカウントとの連携を通じて、メールの整理・要約・優先度付けおよびGoogleカレンダーへの予定自動登録機能を提供します。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">2. AI利用に関する免責事項</h2>
            <p className="leading-relaxed text-sm">
              本アプリは、NVIDIA APIを通じたAIモデルを利用してメールの要約・解析・カレンダー登録の提案を行います。以下の点についてご了承の上でご利用ください。
            </p>
            <div className="bg-error-container/20 border border-error/30 rounded-xl p-4 mt-2 space-y-3">
              <div>
                <p className="text-xs text-[#ffdad6] font-bold">AI生成結果の正確性について</p>
                <p className="text-xs mt-1">
                  AI（NVIDIA API）による生成結果（メール要約・重要度判定・返信文案等）の正確性・完全性・適切性について、本アプリは一切の責任を負いません。AI の出力はあくまで参考情報であり、最終的な判断はユーザー自身が行うものとします。
                </p>
              </div>
              <div>
                <p className="text-xs text-[#ffdad6] font-bold">カレンダー自動登録に関する免責</p>
                <p className="text-xs mt-1">
                  AIによるGoogleカレンダーへの予定自動登録において、日時・場所・内容等の不整合、誤登録、または重複登録が発生した場合であっても、これによって生じた損害・損失・不利益について、本アプリは一切の責任を負いません。自動登録機能をご利用の際は、登録内容を必ずご自身でご確認ください。
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">3. プライバシー・データ保護</h2>
            <p className="leading-relaxed text-sm">
              本アプリにおけるデータの取り扱いについては、別途定める<a href="/privacy" className="text-[#b8c3ff] hover:text-white underline underline-offset-4 transition-colors">プライバシーポリシー</a>に従います。
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li>取得したメールデータ・カレンダーデータは、本アプリのサービス提供目的にのみ使用します。</li>
              <li>AI解析のためにサードパーティ（NVIDIA）へ送信されるデータは、<strong>AIの学習データとして保存・利用されることはありません</strong>。解析完了後、データは速やかに破棄されます。</li>
              <li>ユーザーのデータは他のユーザーと共有されることはなく、完全に分離された状態で管理されます。</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">4. 権限の取り消し・解約について</h2>
            <p className="leading-relaxed text-sm">
              ユーザーはいつでも本アプリによるGoogleアカウントへのアクセス権限を取り消すことができます。
            </p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li>
                Googleアカウントの設定ページ（「セキュリティ」→「サードパーティによるアカウントへのアクセス」）から、本アプリへの権限をいつでも取り消すことができます。
              </li>
              <li>権限を取り消した後は、本アプリはGmailおよびGoogleカレンダーへのアクセスができなくなります。</li>
              <li>権限の取り消しは即時に反映され、以降のデータアクセスは停止されます。</li>
            </ul>
            <p className="leading-relaxed text-sm">
              本アプリのご利用をやめる場合は、上記の方法でGoogle側の権限を取り消すだけで足ります。特別な解約手続きは必要ありません。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">5. 禁止事項</h2>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li>本アプリのリバースエンジニアリング・改ざん・不正アクセス。</li>
              <li>本アプリを利用した違法行為または第三者への損害を与える行為。</li>
              <li>自動化ツールやボットによる過度なアクセス。</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">6. 規約の変更</h2>
            <p className="leading-relaxed text-sm">
              本アプリは、必要に応じて本規約を変更することがあります。変更後も本アプリを継続してご利用いただいた場合は、変更後の規約に同意したものとみなします。重要な変更がある場合は、アプリ内にて通知します。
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
