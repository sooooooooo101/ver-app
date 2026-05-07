import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { customPrompt: true },
  });

  return NextResponse.json({ customPrompt: user?.customPrompt ?? "" });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const customPrompt: string = typeof body.customPrompt === "string" ? body.customPrompt : "";

  await prisma.user.update({
    where: { id: session.user.id },
    data: { customPrompt: customPrompt || null },
  });

  return NextResponse.json({ success: true });
}
