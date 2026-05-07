import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email/resend";
import { getTtlDeletedEmail } from "@/lib/email/templates/ttl";

const TTL_CONFIG = [
  { table: "EmailItem", retentionDays: 30 },
  { table: "ActionProposal", retentionDays: 90 },
  { table: "TaskItem", retentionDays: 90 },
  { table: "CalendarDraft", retentionDays: 30 },
  { table: "Memory", retentionDays: 180 },
  { table: "ActionLog", retentionDays: 90 },
];

export async function GET(request: Request) {
  // 1. Authenticate Vercel Cron
  const authHeader = request.headers.get("Authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const results: any = {};
  const deletionLogDetails: any = {};
  const now = new Date();

  for (const config of TTL_CONFIG) {
    const cutoffDate = new Date(now.getTime() - config.retentionDays * 24 * 60 * 60 * 1000);
    
    // First, find which users will have records deleted to notify them
    let usersToDeleteRecords: { userId: string, count: number }[] = [];

    switch (config.table) {
      case "EmailItem": {
        const groups = await prisma.emailItem.groupBy({
          by: ['userId'],
          where: { createdAt: { lt: cutoffDate } },
          _count: true,
        });
        usersToDeleteRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "ActionProposal": {
        const groups = await prisma.actionProposal.groupBy({
          by: ['userId'],
          where: { createdAt: { lt: cutoffDate } },
          _count: true,
        });
        usersToDeleteRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "TaskItem": {
        const groups = await prisma.taskItem.groupBy({
          by: ['userId'],
          where: { createdAt: { lt: cutoffDate } },
          _count: true,
        });
        usersToDeleteRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "CalendarDraft": {
        const groups = await prisma.calendarDraft.groupBy({
          by: ['userId'],
          where: { createdAt: { lt: cutoffDate } },
          _count: true,
        });
        usersToDeleteRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "Memory": {
        const groups = await prisma.memory.groupBy({
          by: ['userId'],
          where: { createdAt: { lt: cutoffDate } },
          _count: true,
        });
        usersToDeleteRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
      case "ActionLog": {
        const groups = await prisma.actionLog.groupBy({
          by: ['userId'],
          where: { createdAt: { lt: cutoffDate } },
          _count: true,
        });
        usersToDeleteRecords = groups.map(g => ({ userId: g.userId, count: g._count }));
        break;
      }
    }

    // Now perform the deletion
    let deletedCount = 0;
    switch (config.table) {
      case "EmailItem":
        deletedCount = (await prisma.emailItem.deleteMany({ where: { createdAt: { lt: cutoffDate } } })).count;
        break;
      case "ActionProposal":
        deletedCount = (await prisma.actionProposal.deleteMany({ where: { createdAt: { lt: cutoffDate } } })).count;
        break;
      case "TaskItem":
        deletedCount = (await prisma.taskItem.deleteMany({ where: { createdAt: { lt: cutoffDate } } })).count;
        break;
      case "CalendarDraft":
        deletedCount = (await prisma.calendarDraft.deleteMany({ where: { createdAt: { lt: cutoffDate } } })).count;
        break;
      case "Memory":
        deletedCount = (await prisma.memory.deleteMany({ where: { createdAt: { lt: cutoffDate } } })).count;
        break;
      case "ActionLog":
        deletedCount = (await prisma.actionLog.deleteMany({ where: { createdAt: { lt: cutoffDate } } })).count;
        break;
    }

    deletionLogDetails[config.table] = deletedCount;
    results[config.table] = { deleted: deletedCount, usersAffected: usersToDeleteRecords.length };

    // Send emails to affected users
    for (const record of usersToDeleteRecords) {
      if (record.count > 0) {
        // Send email only once a day per table per user to avoid spam, just in case
        const recentNotification = await prisma.notificationLog.findFirst({
          where: {
            userId: record.userId,
            notificationType: "TTL_DELETED_EMAIL",
            targetTable: config.table,
            sentAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) }
          }
        });

        if (!recentNotification) {
          const user = await prisma.user.findUnique({ where: { id: record.userId } });
          if (user && user.email) {
            const todayStr = new Date().toISOString().replace(/T/, ' ').substring(0, 16);
            const { subject, text } = getTtlDeletedEmail(user.name || "ユーザー", config.table, record.count, todayStr);
            
            const emailRes = await sendEmail({ to: user.email, subject, text });

            if (emailRes.success) {
              await prisma.notificationLog.create({
                data: {
                  userId: record.userId,
                  notificationType: "TTL_DELETED_EMAIL",
                  targetTable: config.table,
                }
              });
            }
          }
        }
      }
    }
  }

  // Record into DeletionLog
  const totalDeleted = Object.values(deletionLogDetails).reduce((acc: number, val: any) => acc + (typeof val === 'number' ? val : 0), 0);
  if (totalDeleted > 0) {
    await prisma.deletionLog.create({
      data: {
        userId: "SYSTEM",
        type: "TTL_AUTO",
        details: deletionLogDetails,
      }
    });
  }

  return NextResponse.json({ success: true, results, totalDeleted });
}
