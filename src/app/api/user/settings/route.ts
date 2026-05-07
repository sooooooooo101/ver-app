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
    select: { autoCalendarEnabled: true, pushEnabled: true },
  });

  return NextResponse.json(user ?? { autoCalendarEnabled: false, pushEnabled: false });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const data: { autoCalendarEnabled?: boolean; pushEnabled?: boolean } = {};

  if (typeof body.autoCalendarEnabled === "boolean") {
    data.autoCalendarEnabled = body.autoCalendarEnabled;
  }
  if (typeof body.pushEnabled === "boolean") {
    data.pushEnabled = body.pushEnabled;
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data,
  });

  return NextResponse.json({ ok: true });
}
