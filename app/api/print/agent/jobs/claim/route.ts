import { NextRequest,NextResponse } from "next/server";
import { createHash,timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db/client";
export const runtime="nodejs";
function authorized(req:NextRequest){const expected=process.env.PRINT_AGENT_TOKEN??"",provided=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");if(!expected||!provided)return false;const a=Buffer.from(createHash("sha256").update(expected).digest()),b=Buffer.from(createHash("sha256").update(provided).digest());return timingSafeEqual(a,b)&&provided===expected;}
export async function POST(req:NextRequest){
 if(!authorized(req))return NextResponse.json({error:"Unauthorized print agent."},{status:401});
 const branchId=process.env.PRINT_AGENT_BRANCH_ID??"";const tenantId=process.env.PRINT_AGENT_TENANT_ID??"";if(!branchId||!tenantId)return NextResponse.json({error:"Print agent tenant and branch are not configured."},{status:503});
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select set_config('app.tenant_id',${tenantId},true)`);
  const rows=await tx.execute(sql`WITH candidate AS (SELECT id FROM print_jobs WHERE branch_id=${branchId}::uuid AND status='queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) UPDATE print_jobs p SET status='claimed',claimed_at=now(),attempts=attempts+1,last_error=NULL FROM candidate c WHERE p.id=c.id RETURNING p.id,p.template_key,p.template_version,p.payload,p.attempts`);
  return rows[0]??null;
 });
 return NextResponse.json({job:result});
}
