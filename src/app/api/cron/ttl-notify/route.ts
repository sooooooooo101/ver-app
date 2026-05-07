import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/resend";
import { getTtlWarningEmail } from "@/lib/email/templates/ttl";

const TTL_CONFIG = [
  { table: "EmailItem", retentionDays: 30, warningDays: 7 },
  { table: "ActionProposal", retentionDays: 90, warningDays: 7 },
  { table: "TaskItem", retentionDays: 90, warningDays: 7 },
  { table: "CalendarDraft", retentionDays: 30, warningDays: 7 },
  { table: "Memory", retentionDays: 180, warningDays: 7 },
  { table: "ActionLog", retentionDays: 90, warningDays: 7 },
];

export async function GET(request: Request) {
  // 1. Authenticate Vercel Cron
  const authHeader = request.headers.get("Authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const results: any = {};
  const now = new Date();

  for (const config of TTL_CONFIG) {
    const targetAgeDays = config.retentionDays - config.warningDays;
    
    // Find records created exactly `targetAgeDays` ago (within a 24-hour window)
    const upperLimit = new Date(now.getTime() - targetAgeDays * 24 * 60 * 60 * 1000);
    const lowerLimit = new Date(upperLimit.getTime() - 24 * 60 * 60 * 1000);

    // Dynamic query using Prisma's model delegation is slightly tricky with TypeScript
    // We use a switch or mapping to safely query each table
    let usersWithOldRecords: { userId: string, count: number }[] = [];

    switch (config.table) {
      case "EmailItem": {
        const groups = await prisma.emailItem.groupBy({
          by: ['userId'],
          where: { createdAt: { gte: lowerLimit, lt: upperLimit } },
          _count: true,
        });
        usersWithOldRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "ActionProposal": {
        const groups = await prisma.actionProposal.groupBy({
          by: ['userId'],
          where: { createdAt: { gte: lowerLimit, lt: upperLimit } },
          _count: true,
        });
        usersWithOldRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "TaskItem": {
        const groups = await prisma.taskItem.groupBy({
          by: ['userId'],
          where: { createdAt: { gte: lowerLimit, lt: upperLimit } },
          _count: true,
        });
        usersWithOldRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "CalendarDraft": {
        const groups = await prisma.calendarDraft.groupBy({
          by: ['userId'],
          where: { createdAt: { gte: lowerLimit, lt: upperLimit } },
          _count: true,
        });
        usersWithOldRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "Memory": {
        const groups = await prisma.memory.groupBy({
          by: ['userId'],
          where: { createdAt: { gte: lowerLimit, lt: upperLimit } },
          _count: true,
        });
        usersWithOldRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "ActionLog": {
        const groups = await prisma.actionLog.groupBy({
          by: ['userId'],
          where: { createdAt: { gte: lowerLimit, lt: upperLimit } },
          _count: true,
        });
        usersWithOldRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
    }

    let notifiedCount = 0;

    for (const record of usersWithOldRecords) {
      // Check if we already notified them within 24 hours
      const recentNotification = await prisma.notificationLog.findFirst({
        where: {
          userId: record.userId,
          notificationType: "TTL_WARNING_EMAIL",
          targetTable: config.table,
          sentAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) }
        }
      });

      if (!recentNotification) {
        // Fetch user email
        const user = await prisma.user.findUnique({ where: { id: record.userId } });
        if (user && user.email) {
          const deletionDate = new Date(now.getTime() + config.warningDays * 24 * 60 * 60 * 1000)
            .toISOString().split('T')[0];
          
          const { subject, text } = getTtlWarningEmail(user.name || "ユーザー", config.table, record.count, deletionDate);
          
          const emailRes = await sendEmail({
            to: user.email,
            subject,
            text
          });

          if (emailRes.success) {
            // Log notification
            await prisma.notificationLog.create({
              data: {
                userId: record.userId,
                notificationType: "TTL_WARNING_EMAIL",
                targetTable: config.table,
              }
            });
            notifiedCount++;
          } else {
            console.error(`Failed to send TTL warning to ${user.email} for ${config.table}`);
          }
        }
      }
    }

    results[config.table] = { found: usersWithOldRecords.length, notified: notifiedCount };
  }

  return NextResponse.json({ success: true, results });
}
