import { getGoogleClient } from "@/lib/google-api";

export interface FetchedEmail {
  id: string;
  subject: string;
  sender: string;
  snippet: string;
  body: string;
}

export async function fetchUnreadEmails(userId: string, maxResults: number = 5): Promise<FetchedEmail[]> {
  const { gmail } = await getGoogleClient(userId);

  // 未読メール（INBOX の UNREAD）を maxResults 件取得
  const response = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread in:inbox",
    maxResults,
  });

  const messages = response.data.messages || [];
  const emails: FetchedEmail[] = [];

  for (const message of messages) {
    if (!message.id) continue;

    const emailDetail = await gmail.users.messages.get({
      userId: "me",
      id: message.id,
      format: "full",
    });

    const headers = emailDetail.data.payload?.headers;
    const subject = headers?.find((h) => h.name?.toLowerCase() === "subject")?.value || "No Subject";
    const sender = headers?.find((h) => h.name?.toLowerCase() === "from")?.value || "Unknown Sender";
    const snippet = emailDetail.data.snippet || "";
    
    // HTML/PlainText が複数パートに分かれている場合の簡単な本文抽出
    let body = snippet;
    const parts = emailDetail.data.payload?.parts;
    if (parts && parts.length > 0) {
      const textPart = parts.find((p) => p.mimeType === "text/plain");
      if (textPart && textPart.body?.data) {
        body = Buffer.from(textPart.body.data, "base64").toString("utf-8");
      }
    } else if (emailDetail.data.payload?.body?.data) {
      body = Buffer.from(emailDetail.data.payload.body.data, "base64").toString("utf-8");
    }

    emails.push({
      id: message.id,
      subject,
      sender,
      snippet,
      body,
    });
  }

  return emails;
}
