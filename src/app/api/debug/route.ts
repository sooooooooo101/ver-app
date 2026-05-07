import { NextResponse } from "next/server"

export async function GET() {
  const results: Record<string, any> = {
    timestamp: new Date().toISOString(),
    env: {
      DATABASE_URL_set: !!process.env.DATABASE_URL,
      DATABASE_URL_prefix: process.env.DATABASE_URL?.substring(0, 30) + "...",
      AUTH_GOOGLE_ID_set: !!process.env.AUTH_GOOGLE_ID,
      AUTH_GOOGLE_ID_length: process.env.AUTH_GOOGLE_ID?.length,
      AUTH_GOOGLE_SECRET_set: !!process.env.AUTH_GOOGLE_SECRET,
      AUTH_SECRET_set: !!process.env.AUTH_SECRET,
      AUTH_URL: process.env.AUTH_URL,
      NODE_ENV: process.env.NODE_ENV,
    },
  }

  // Test 1: Can we import PrismaClient?
  try {
    const { PrismaClient } = await import("@/generated/prisma")
    results.prisma_import = "OK"
  } catch (e: any) {
    results.prisma_import = `FAILED: ${e.message}`
  }

  // Test 2: Can we create a Pool and connect?
  try {
    const { Pool } = await import("pg")
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
    const client = await pool.connect()
    const res = await client.query("SELECT 1 as test")
    client.release()
    await pool.end()
    results.db_connection = `OK - query returned: ${JSON.stringify(res.rows)}`
  } catch (e: any) {
    results.db_connection = `FAILED: ${e.message}`
  }

  // Test 3: Can we create PrismaClient with adapter and query?
  try {
    const { PrismaClient } = await import("@/generated/prisma")
    const { Pool } = await import("pg")
    const { PrismaPg } = await import("@prisma/adapter-pg")
    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
    const adapter = new PrismaPg(pool)
    const prisma = new PrismaClient({ adapter })
    const userCount = await prisma.user.count()
    results.prisma_query = `OK - user count: ${userCount}`
    await prisma.$disconnect()
    await pool.end()
  } catch (e: any) {
    results.prisma_query = `FAILED: ${e.message} | ${e.stack?.slice(0, 300)}`
  }

  // Test 4: Can we initialize NextAuth config?
  try {
    const { auth } = await import("@/lib/auth")
    results.nextauth_init = "OK"
  } catch (e: any) {
    results.nextauth_init = `FAILED: ${e.message} | ${e.stack?.slice(0, 300)}`
  }

  return NextResponse.json(results, { status: 200 })
}
