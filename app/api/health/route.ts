import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const configured = Boolean(process.env.DATABASE_URL);
  if (!configured) return NextResponse.json({ok:false,service:"saloonos",database:"not_configured",message:"DATABASE_URL is missing."},{status:503});
  try {
    await db.execute(sql`select 1`);
    return NextResponse.json({ok:true,service:"saloonos",database:"connected",timestamp:new Date().toISOString()},{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    console.error("[health] Database connection failed:",error);
    return NextResponse.json({ok:false,service:"saloonos",database:"unavailable",message:"The application is running but cannot connect to PostgreSQL."},{status:503});
  }
}
