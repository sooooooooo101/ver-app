export function getTtlWarningEmail(userName: string, tableName: string, count: number, scheduledDeletionDate: string) {
  const subject = `【VER】データの自動削除予告(7日後)`;
  const text = `${userName}様

verをご利用いただきありがとうございます。

ご利用のデータの一部が、保存期間を経過するため、7日後に自動削除される予定です。

【削除予定のデータ】
- ${tableName}: ${count}件
- 削除予定日: ${scheduledDeletionDate}

データを引き続き保持されたい場合は、ver内で再度操作いただくことで保持期間が延長されます。
削除を希望される場合は、本日以降の操作は不要です。

本通知は、データの透明性確保のため自動送信しております。

VER 運営事務局`;

  return { subject, text };
}

export function getTtlDeletedEmail(userName: string, tableName: string, count: number, deletionDate: string) {
  const subject = `【VER】データの自動削除を実行しました`;
  const text = `${userName}様

本日、保存期間を経過したデータを自動削除いたしました。

【削除されたデータ】
- ${tableName}: ${count}件
- 削除実行日: ${deletionDate}

削除されたデータの復元はできません。
ご質問・ご不明点がございましたら、本メールへご返信ください。

VER 運営事務局`;

  return { subject, text };
}
