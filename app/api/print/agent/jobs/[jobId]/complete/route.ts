import { NextRequest,NextResponse } from "next/server";
import { createHash,timingSafeEqual } from "node:crypto";
import { and,eq,sql } from "drizzle-orm";
import { db } from "@/db/client";
import { printJobs } from "@/db/schema";
export const runtime="nodejs";
function authorized(req:NextRequest){const expected=process.env.PRINT_AGENT_TOKEN??"",provided=(req.headers.get("authorization")??"").replace(/^Bearer\s+/i,"");if(!expected||!provided)return false;const a=Buffer.from(createHash("sha256").update(expected).digest()),b=Buffer.from(createHash("sha256").update(provided).digest());return timingSafeEqual(a,b)&&provided===expected;}
export async function POST(req:NextRequest,{params}:{params:Promise<{jobId:string}>}){
 if(!authorized(req))return NextResponse.json({error:"Unauthorized print agent."},{status:401});
 const branchId=process.env.PRINT_AGENT_BRANCH_ID??"";const tenantId=process.env.PRINT_AGENT_TENANT_ID??"";const {jobId}=await params;if(!branchId||!tenantId)return NextResponse.json({error:"Print agent tenant and branch are not configured."},{status:503});let body:any;try{body=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 const printed=body.status==="printed";if(!printed&&body.status!=="failed")return NextResponse.json({error:"Status must be printed or failed."},{status:400});
 const result=await db.transaction(async tx=>{await tx.execute(sql`select set_config('app.tenant_id',${tenantId},true)`);return tx.update(printJobs).set({status:printed?"printed":"failed",completedAt:printed?new Date():null,lastError:printed?null:String(body.error??"Print failed").slice(0,1000)}).where(and(eq(printJobs.id,jobId),eq(printJobs.branchId,branchId),eq(printJobs.status,"claimed"))).returning({id:printJobs.id,status:printJobs.status})});
 if(!result.length)return NextResponse.json({error:"Print job not found or no longer claimed."},{status:404});
 return NextResponse.json({job:result[0]});
}
