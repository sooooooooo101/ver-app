import { auth as googleAuth } from "@googleapis/gmail";
import { gmail } from "@googleapis/gmail";
import { calendar } from "@googleapis/calendar";
import { prisma } from "./prisma";

export async function getGoogleClient(userId: string) {
  const account = await prisma.account.findFirst({
    where: {
      userId: userId,
      provider: "google",
    },
  });

  if (!account || !account.access_token) {
    throw new Error("Google account not linked or access token missing");
  }

  const oauth2Client = new googleAuth.OAuth2(
    process.env.AUTH_GOOGLE_ID,
    process.env.AUTH_GOOGLE_SECRET
  );

  oauth2Client.setCredentials({
    access_token: account.access_token,
    refresh_token: account.refresh_token,
    expiry_date: account.expires_at ? account.expires_at * 1000 : undefined,
  });

  return {
    gmail: gmail({ version: "v1", auth: oauth2Client }),
    calendar: calendar({ version: "v3", auth: oauth2Client }),
  };
}
