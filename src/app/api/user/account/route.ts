import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function DELETE(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // 1. Googleトークンの失効処理
    const account = await prisma.account.findFirst({
      where: {
        userId,
        provider: "google",
      },
    });

    if (account) {
      const tokenToRevoke = account.refresh_token || account.access_token;
      if (tokenToRevoke) {
        try {
          const response = await fetch("https://oauth2.googleapis.com/revoke", {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: `token=${tokenToRevoke}`,
          });

          if (!response.ok) {
            console.error("Google token revocation returned non-200 status:", response.status);
          }
        } catch (err) {
          console.error("Error during Google token revocation:", err);
          // 失効に失敗してもローカルの削除処理は続行する
        }
      }
    }

    // 2. ログ記録とUserレコードの削除（Cascadeで全データ削除）
    await prisma.$transaction([
      prisma.deletionLog.create({
        data: {
          userId,
          type: "ACCOUNT",
          details: { message: "Account deleted and Google token revoked" },
        },
      }),
      prisma.user.delete({
        where: { id: userId },
      }),
    ]);

    return NextResponse.json({ message: "Account successfully deleted" }, { status: 200 });

  } catch (error) {
    console.error("Account Deletion Error:", error);
    return NextResponse.json({ error: "Failed to delete account" }, { status: 500 });
  }
}
