COO型AI秘書アプリ "VER" - 開発設計・実装計画書
1. プロジェクト概要
ユーザー（CEO）からの曖昧な指示や散らばった情報を、COO型AIが受け取り、分類し、実行可能な形（提案）に落とし込むAI秘書アプリケーション。
完全自律ではなく**「提案 → 確認（承認） → 実行」**のワークフローを厳格に守り、ユーザーに安心感を与えることをコアバリューとする。最初のMVPはGoogle Workspace（Gmail, Calendar）連携に特化する。
2. 技術スタック
迅速なMVP開発とAI連携を考慮し、以下のスタックを採用する。
フロントエンド・バックエンド: Next.js (App Router), TypeScript
UIコンポーネント: Tailwind CSS, shadcn/ui (シンプルで実用的なUIを高速構築)
データベース: PostgreSQL
ORM: Prisma
認証・外部連携: NextAuth.js (Auth.js) - Google Provider (Gmail, Calendarスコープの取得必須)
AI連携: Vercel AI SDK, OpenAI API (または Anthropic API) - 構造化出力 (Structured Outputs) を多用する。
3. システムアーキテクチャと処理フロー
認証・認可: NextAuthでGoogleログイン。Gmail/CalendarのアクセストークンをDBに保存。
バックグラウンド処理: Next.js Route Handlers(API)から定期的にGmail APIを叩き、未読の重要メールを取得。
AI処理 (秘書AI): 取得したメール本文をAIに渡し、「要約」「緊急度」「タスク抽出」「予定候補抽出」「返信案作成」をJSON形式で出力させる。
提案生成: AIの出力を元に、DBに ActionProposal (提案) と CalendarDraft などを保存。
ユーザー承認: フロントエンドでユーザーが提案を確認し「承認」ボタンを押す。
実行とログ: 承認されたアクション（例：返信下書き作成、カレンダー登録）をGoogle API経由で実行。結果を ActionLog に記録。
4. データベース設計 (Prisma Schema 案)
Claude Codeは以下のスキーマをベースにDBを構築すること。
code
Prisma
model User {
  id            String    @id @default(cuid())
  name          String?
  email         String?   @unique
  emailVerified DateTime?
  image         String?
  accounts      Account[]
  sessions      Session[]
  logs          ActionLog[]
}

// NextAuth標準のAccountモデル（Google APIトークン保存用）
model Account {
  // ... (NextAuth standard fields: access_token, refresh_token, etc.)
}

model EmailItem {
  id          String   @id @default(cuid())
  userId      String
  messageId   String   @unique
  subject     String
  sender      String
  snippet     String
  summary     String?  // AIによる要約
  priority    String   // High, Medium, Low
  status      String   // Unread, Processed, Replied
  createdAt   DateTime @default(now())
}

model TaskItem {
  id            String   @id @default(cuid())
  userId        String
  title         String
  deadline      DateTime?
  priority      String
  sourceEmailId String?  // 抽出元のメールID
  status        String   // Todo, Done
  createdAt     DateTime @default(now())
}

model CalendarDraft {
  id            String   @id @default(cuid())
  userId        String
  title         String
  startTime     DateTime
  endTime       DateTime
  attendees     String?  // JSON or comma separated
  sourceEmailId String?
  status        String   // Draft, Approved, Rejected, Registered
  createdAt     DateTime @default(now())
}

model ActionProposal {
  id          String   @id @default(cuid())
  userId      String
  type        String   // EmailReply, CreateTask, RegisterCalendar
  status      String   // Pending, Approved, Rejected
  data        Json     // 提案内容の詳細（返信本文など）
  createdAt   DateTime @default(now())
}

model ActionLog {
  id          String   @id @default(cuid())
  userId      String
  action      String   // 例: "メール要約", "カレンダー登録"
  description String
  createdAt   DateTime @default(now())
}
5. 画面設計 (UI要件)
1画面（SPA的アプローチ）で完結させる。レイアウトはダッシュボード形式。
左サイドバー: メニュー (ホーム, 設定) と「AIの実行ログ (ActionLog) のストリーム」を表示。
メインエリア:
上部: 「COOへの指示入力欄」（チャット風入力フォーム）
中部 (Inbox): 未処理のメール要約、今日のタスクリスト
下部 (Proposals): AIからの提案リスト（例：「以下の予定をカレンダーに登録しますか？ [承認] / [却下]」）
6. 開発フェーズと実装マイルストーン (Claude Codeへの指示)
Claude Codeは、以下のPhase 1から順番に実装を進めること。各Phaseが終わるごとに動作確認を行い、次のPhaseへ進むこと。
Phase 1: プロジェクト基盤の構築
Next.js (App Router) プロジェクトのセットアップ
Tailwind CSS, shadcn/ui の導入
Prisma のセットアップと上記のDBスキーマの定義
PostgreSQL へのマイグレーション実行
Phase 2: Google 認証と API 連携準備
NextAuth を用いた Google ログインの実装
スコープ設定 (https://www.googleapis.com/auth/gmail.readonly, https://www.googleapis.com/auth/calendar, https://www.googleapis.com/auth/gmail.compose)
アクセストークン・リフレッシュトークンをDBに保存する処理
Google APIクライアントの初期化ユーティリティ作成
Phase 3: 秘書AIコア機能 (メール取得と要約)
Gmail APIから最新の未読メールを取得するバッチ/API実装
Vercel AI SDK を用いて、取得したメールの「要約」「緊急度判定」を行うAIプロンプトの実装（JSON構造化出力）
結果を EmailItem に保存
ActionLog に「メールを取得し要約しました」と記録
Phase 4: 提案(Proposal)と抽出機能
メール本文から「カレンダー候補 (CalendarDraft)」「タスク (TaskItem)」「返信案 (ActionProposal)」を抽出・生成するAI処理の実装
生成されたデータを各DBテーブル（status: Pending / Draft）として保存するロジックの構築
Phase 5: UI構築と承認フローの実装
ダッシュボードUIの構築 (shadcn/uiの Card, Button, Input 等を使用)
未処理メール、タスク、AI提案 (ActionProposal) を表示するコンポーネント
ユーザーが「承認」ボタンを押した際、実際にGoogle Calendarへ予定を登録する、またはGmailの下書きを作成するAPIの実装
実行結果をログ表示コンポーネントに反映
Phase 6: COOインターフェースの実装
ユーザーからのテキスト入力（「今日やること整理して」「この案件進めたい」）を受け取るAPIの作成
AIが入力意図を解釈し、Phase 3,4の機能（メール確認、タスク整理等）をトリガーするルーティング機能の実装
7. Claude Codeへのコーディングルール
安全第一: 「勝手に送信」「勝手に登録」するコードは絶対に書かないこと。必ず DB 上で Draft/Pending 状態にし、ユーザーの明示的な API コール（承認）を挟むこと。
ログの徹底: 何か非同期処理やAI処理を行った際は、必ず ActionLog に記録を残すコードを含めること。
型の厳格化: TypeScriptの型定義をサボらないこと。特にAIからのJSON出力のパースには zod などのバリデーションライブラリを使用すること。
シンプルさ: MVPなので過剰な抽象化は避ける。エラーハンドリングはしっかり行い、コンソールだけでなくUI上にトーストで表示すること。
[Claude Codeへの初期コマンド]
このファイルを読み込みました。Phase 1 から実行を開始してください。実行計画に同意する場合は、最初のセットアップコマンドを実行してください。