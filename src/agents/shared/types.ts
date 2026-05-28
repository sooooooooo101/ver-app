export type UnifiedTask = {
  id: string; // 'gmail-xxx', 'manual-xxx', 'notion-xxx' などプレフィックス付き
  source: 'gmail' | 'manual' | 'notion';
  title: string;
  description: string | null;
  deadline: Date | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | null;
  isCompleted: boolean;
  createdAt: Date;
  externalUrl: string | null; // NotionページURL等。Gmail/手動はnull
  metadata: Record<string, unknown>;
};
