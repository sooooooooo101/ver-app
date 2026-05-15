import { Metadata } from "next";

export const metadata: Metadata = {
  title: "プライバシーポリシー - VER",
  description: "VER のプライバシーポリシー(個人情報の取扱いについて)",
};

const LAST_UPDATED = "2026年5月15日";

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
              <span className="text-xl font-bold text-on-surface-variant">Privacy Policy for VER</span>
            </h1>
            <p className="text-sm">最終更新日: {LAST_UPDATED}</p>
          </div>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第1条 はじめに</h2>
            <p className="leading-relaxed text-sm">
              本プライバシーポリシー(以下「本ポリシー」)は、VER(以下「本サービス」)を提供する個人事業主(屋号「VER」、以下「当方」)が、本サービスの利用者(以下「ユーザー」)から取得する個人情報の取扱いについて定めるものです。
            </p>
            <p className="leading-relaxed text-sm">
              本サービスは現在、テスト運用段階(Phase 0)にあり、限定されたテストユーザーのみが利用できます。本ポリシーは、本サービスの設計および運用実態に基づいて作成されており、ユーザーが本サービスを利用する前に必ず本ポリシーをお読みいただき、ご同意いただく必要があります。
            </p>
            <p className="leading-relaxed text-sm">
              本ポリシーは、テスト運用段階の進行や独自ドメインへの移行等に伴い、随時改定される可能性があります。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第2条 取得する情報</h2>
            <p className="leading-relaxed text-sm">当方は、本サービスを通じて以下の情報を取得します。</p>
            
            <h3 className="text-lg font-bold text-white mt-4">2.1 Googleアカウントを通じて取得する情報</h3>
            <p className="leading-relaxed text-sm">ユーザーが本サービスにGoogleアカウントでログインする際、ユーザーの明示的な同意のもと、以下のスコープへのアクセスを要求します。</p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li><strong>(1) Gmailデータ(https://www.googleapis.com/auth/gmail.readonly)</strong>: メールの件名、送信者、受信日時、抜粋、本文、ラベル、スレッドID</li>
              <li><strong>(2) Google カレンダーデータ(https://www.googleapis.com/auth/calendar)</strong>: 既存のカレンダー予定の読み取り、新規予定の作成および編集権限(本サービスが提案するタスクをカレンダーに登録するため)</li>
              <li><strong>(3) 認証情報</strong>: Googleアカウントのメールアドレス、表示名、プロフィール画像URL、OAuth 2.0 アクセストークン、リフレッシュトークン</li>
            </ul>

            <h3 className="text-lg font-bold text-white mt-4">2.2 本サービスの利用過程で生成・取得する情報</h3>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li>ユーザーがアプリ内で行った操作のログ</li>
              <li>AI解析の結果生成されたデータ(メールの要約、抽出されたタスク、提案内容、AIの記憶等)</li>
              <li>プッシュ通知の購読情報</li>
            </ul>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第3条 利用目的</h2>
            <p className="leading-relaxed text-sm">当方は、取得した情報を以下の目的でのみ利用します。</p>
            <ul className="list-decimal list-inside space-y-2 text-sm pl-2">
              <li>AIによる受信メールの内容解析、要約、重要度判定</li>
              <li>メール内容に基づくタスクおよびカレンダー予定の自動提案・登録</li>
              <li>ユーザーに代わる返信文ドラフトの作成</li>
              <li>AIによるパーソナライズ精度の維持・向上(ユーザーごとの利用傾向の記憶)</li>
              <li>本サービスの提供、維持、改善</li>
              <li>不具合対応およびセキュリティ確保</li>
              <li>ユーザーからの問い合わせへの対応</li>
            </ul>
            <p className="leading-relaxed text-sm mt-2">当方は、上記の目的を超えて情報を利用することはありません。</p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第4条 第三者AIサービス(OpenRouter)へのデータ送信</h2>
            
            <h3 className="text-lg font-bold text-white mt-4">4.1 送信内容</h3>
            <p className="leading-relaxed text-sm">
              本サービスは、メールの内容解析を行うため、ユーザーから取得したメール本文(全文)、件名、送信者情報、関連するカレンダー情報を、OpenRouter, Inc.(以下「OpenRouter」)が運営するAPIゲートウェイサービスを経由して、Meta社が開発した大規模言語モデル「Llama 3.3 70B Instruct」に送信します。<br/>
              OpenRouterは、複数のAI推論プロバイダー(AkashML、DeepInfra、Together AI等)に対するルーティングサービスを提供しており、リクエストごとに最適なプロバイダーが選択されます。
            </p>

            <h3 className="text-lg font-bold text-white mt-4">4.2 送信先の所在地</h3>
            <p className="leading-relaxed text-sm">
              OpenRouterおよびそのプロバイダーのサーバーは、主に米国に所在します。したがって、本サービスを利用することにより、ユーザーの個人情報は日本国外(主に米国)に所在する第三者に提供されることとなります。
            </p>

            <h3 className="text-lg font-bold text-white mt-4">4.3 データ取扱いに関する当方の措置</h3>
            <p className="leading-relaxed text-sm">当方は、OpenRouterの提供する以下のプライバシー保護機能を有効化しています。</p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li><strong>(1) Zero Data Retention(ZDR)機能: </strong>当方のOpenRouterアカウントでは「Always enforce ZDR(常時ZDR強制)」設定を有効化しており、これによりOpenRouterのZDR要件を満たすエンドポイントのみにルーティングが行われる仕組みとなっています。加えて、API呼び出しごとにリクエスト本体にもZDR強制パラメータ(<code>provider.zdr: true</code>)を含めており、二重の保護を実装しています。</li>
              <li><strong>(2) 訓練利用への不同意: </strong>OpenRouter上で「Allow providers to train on inputs」設定を無効化しており、プロバイダーがリクエストデータをAIモデルの訓練に使用することへの同意を撤回しています。</li>
              <li><strong>(3) プロンプトログ保存の無効化: </strong>OpenRouter上で「Enable prompt logging」設定を無効化しており、OpenRouter自体がプロンプトおよび応答を保存しない設定としています。</li>
            </ul>
            <div className="bg-error-container/20 border border-error/30 rounded-xl p-4 mt-4">
              <p className="text-xs text-[#ffdad6] mt-1">ただし、当方はOpenRouterおよびそのプロバイダーではないため、これら第三者のデータ取扱いを直接管理することはできません。最新の取扱い状況については、OpenRouterの<a href="https://openrouter.ai/privacy" target="_blank" rel="noopener noreferrer" className="text-[#b8c3ff] hover:text-white underline underline-offset-4 transition-colors">プライバシーポリシー</a>をご確認ください。</p>
            </div>

            <h3 className="text-lg font-bold text-white mt-4">4.4 ユーザーの同意</h3>
            <p className="leading-relaxed text-sm">
              ユーザーは、本サービスの利用を開始することにより、上記の第三者へのデータ提供および国外への提供について、個人情報の保護に関する法律第28条に基づき同意したものとみなされます。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第5条 データの保存</h2>
            
            <h3 className="text-lg font-bold text-white mt-4">5.1 保存場所</h3>
            <p className="leading-relaxed text-sm">
              当方は、ユーザーから取得した情報および本サービスの利用過程で生成された情報を、Supabase Inc.(以下「Supabase」)が提供するクラウドデータベースに保存します。Supabaseのサーバーは米国に所在します。
            </p>

            <h3 className="text-lg font-bold text-white mt-4">5.2 保存期間</h3>
            <p className="leading-relaxed text-sm">当方は、データ種別ごとに以下の最大保存期間を設定し、超過分は自動削除する仕組みを実装しています。</p>
            
            <div className="overflow-x-auto mt-4 mb-4">
              <table className="w-full text-sm text-left border-collapse border border-white/20">
                <thead className="bg-white/5">
                  <tr>
                    <th className="border border-white/20 px-4 py-2 font-bold text-white whitespace-nowrap">データ種別</th>
                    <th className="border border-white/20 px-4 py-2 font-bold text-white whitespace-nowrap">最大保存期間</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-white/20 px-4 py-2">受信メールデータ(本文、件名等)</td>
                    <td className="border border-white/20 px-4 py-2">30日</td>
                  </tr>
                  <tr className="bg-white/5">
                    <td className="border border-white/20 px-4 py-2">カレンダー下書き</td>
                    <td className="border border-white/20 px-4 py-2">30日</td>
                  </tr>
                  <tr>
                    <td className="border border-white/20 px-4 py-2">抽出されたタスク・タスク提案</td>
                    <td className="border border-white/20 px-4 py-2">90日</td>
                  </tr>
                  <tr className="bg-white/5">
                    <td className="border border-white/20 px-4 py-2">アクションログ</td>
                    <td className="border border-white/20 px-4 py-2">90日</td>
                  </tr>
                  <tr>
                    <td className="border border-white/20 px-4 py-2">AIの記憶(パーソナライズ用)</td>
                    <td className="border border-white/20 px-4 py-2">180日</td>
                  </tr>
                  <tr className="bg-white/5">
                    <td className="border border-white/20 px-4 py-2">データ削除の実行ログ</td>
                    <td className="border border-white/20 px-4 py-2">365日</td>
                  </tr>
                  <tr>
                    <td className="border border-white/20 px-4 py-2">Googleアカウント認証情報</td>
                    <td className="border border-white/20 px-4 py-2">ユーザー操作で削除されるまで</td>
                  </tr>
                  <tr className="bg-white/5">
                    <td className="border border-white/20 px-4 py-2">ユーザーアカウント本体</td>
                    <td className="border border-white/20 px-4 py-2">ユーザー操作で削除されるまで</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <p className="leading-relaxed text-sm">
              期間は、各レコードの作成日時を起点として計測します。<br/>
              なお、本サービスのテスト運用開始時点(2026年5月8日)から30日間は、TTL(自動削除)処理の猶予期間として、削除を停止しています。猶予期間明け(2026年6月6日以降)から、上記の保存期間ポリシーが本格稼働します。
            </p>

            <h3 className="text-lg font-bold text-white mt-4">5.3 削除前の通知</h3>
            <p className="leading-relaxed text-sm">
              データの自動削除実行の7日前および実行直後に、当方は対象ユーザーへ通知メールを送信します。これにより、ユーザーは削除予定のデータを認識し、必要に応じて再操作によりデータの保持期間を延長できます。<br/>
              通知メールの送信には、Resend(米国所在のメール配信サービス)を利用しています。
            </p>

            <h3 className="text-lg font-bold text-white mt-4">5.4 セキュリティ対策</h3>
            <p className="leading-relaxed text-sm">
              当方は、アプリケーション層でのユーザー識別子フィルタリングと、データベース層のセキュリティ機能の組み合わせにより、ユーザー単位でデータを論理的に分離しています。これにより、他のユーザーが特定ユーザーのデータにアクセスすることはできません。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第6条 ユーザーの権利</h2>
            
            <h3 className="text-lg font-bold text-white mt-4">6.1 アクセス権・訂正権・削除権</h3>
            <p className="leading-relaxed text-sm">ユーザーは、自身の個人情報について、以下の権利を行使することができます。</p>
            <ul className="list-disc list-inside space-y-2 text-sm pl-2">
              <li><strong>(1) データの一括削除: </strong>本サービスの設定画面から「データ削除」を実行することで、当方が保存しているユーザーのメールデータ、カレンダードラフト、タスク、AIの記憶、提案履歴を一括削除できます。</li>
              <li><strong>(2) アカウントの削除: </strong>本サービスの設定画面から「アカウント削除」を実行することで、上記データに加え、ユーザーアカウント自体を削除し、Googleアカウントとの連携を自動的に解除します。</li>
              <li><strong>(3) Googleアカウント側からの連携解除: </strong>ユーザーは、Googleアカウントの設定画面(<a href="https://myaccount.google.com/connections" target="_blank" rel="noopener noreferrer" className="text-[#b8c3ff] hover:text-white underline underline-offset-4 transition-colors">https://myaccount.google.com/connections</a>)から、本サービスへのアクセス権限を取り消すことができます。</li>
            </ul>

            <h3 className="text-lg font-bold text-white mt-4">6.2 開示請求等</h3>
            <p className="leading-relaxed text-sm">
              ユーザーが個人情報の保護に関する法律に基づく開示・訂正・利用停止等を請求される場合、第10条に記載の連絡先までご連絡ください。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第7条 第三者への提供</h2>
            <p className="leading-relaxed text-sm">当方は、以下の場合を除き、ユーザーの個人情報を第三者に提供することはありません。</p>
            <ul className="list-decimal list-inside space-y-2 text-sm pl-2">
              <li>ユーザーの同意がある場合</li>
              <li>法令に基づく場合</li>
              <li>人の生命、身体または財産の保護のために必要であって、ユーザーの同意を得ることが困難な場合</li>
              <li>第4条に定めるOpenRouter経由の AI処理(本サービスの本質的機能のため)</li>
              <li>第5条3項に定めるResend経由の通知メール送信(本サービスの透明性確保のため)</li>
            </ul>
            <p className="leading-relaxed text-sm mt-2">
              なお、本サービスのインフラ提供事業者(Supabase、Vercel、Resend等)は、個人情報の保護に関する法律上の「委託先」にあたり、第三者提供には該当しません。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第8条 未成年者の利用</h2>
            <p className="leading-relaxed text-sm">
              本サービスは、満18歳以上の方を対象としています。満18歳未満の方は、本サービスをご利用いただけません。<br/>
              ユーザーは本サービスの利用開始時に、満18歳以上であることを表明したものとみなします。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第9条 本ポリシーの変更</h2>
            <p className="leading-relaxed text-sm">
              当方は、法令の改正、本サービスの仕様変更、その他必要に応じて本ポリシーを変更することがあります。重要な変更がある場合は、本サービス上で事前に告知します。
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] border-b border-white/10 pb-2">第10条 お問い合わせ先</h2>
            <p className="leading-relaxed text-sm">
              本ポリシーに関するお問い合わせ、個人情報に関する開示・訂正・削除請求等は、以下の連絡先までご連絡ください。
            </p>
            <ul className="list-none space-y-2 text-sm pl-2">
              <li><strong>運営者:</strong> VER(屋号)</li>
              <li><strong>お問い合わせ:</strong> VER お問い合わせ窓口</li>
              <li><strong>メールアドレス:</strong> gajml84460@gmail.com</li>
            </ul>
            <p className="leading-relaxed text-sm mt-2">
              なお、当方は独自ドメイン取得後、お問い合わせ用のメールアドレスを変更する予定です。変更時は本ポリシーの最終更新日を改定し、本サービス上で告知します。
            </p>
          </section>

          <section className="space-y-4 border-t border-white/10 pt-4">
            <h2 className="text-xl font-bold text-[#b8c3ff] pb-2">附則</h2>
            <p className="leading-relaxed text-sm">本ポリシーは、2026年5月10日より施行します。</p>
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
