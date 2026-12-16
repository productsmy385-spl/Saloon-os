import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, branches, customers, invoiceItems, invoices, printJobs } from "@/db/schema";
import { getTenantAccess } from "@/lib/tenant-access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
export const runtime="nodejs";
const member=(a:any)=>({tenantId:a.tenant.id,userId:a.user.id,role:a.membership.role,permissions:a.membership.permissions??[]});
export async function GET(req:NextRequest){
 const a=await getTenantAccess();if(!a||!hasPermission(member(a),PERMISSIONS.posRead))return NextResponse.json({error:"Print access required."},{status:403});
 const limit=Math.min(Math.max(Number(req.nextUrl.searchParams.get("limit")??30),1),100);
 const rows=await db.transaction(async tx=>{await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);return tx.select({id:printJobs.id,branchId:printJobs.branchId,printerId:printJobs.printerId,templateKey:printJobs.templateKey,status:printJobs.status,attempts:printJobs.attempts,lastError:printJobs.lastError,createdAt:printJobs.createdAt,completedAt:printJobs.completedAt}).from(printJobs).where(eq(printJobs.tenantId,a.tenant.id)).orderBy(desc(printJobs.createdAt)).limit(limit)});
 return NextResponse.json({jobs:rows});
}
export async function POST(req:NextRequest){
 const a=await getTenantAccess();if(!a||!hasPermission(member(a),PERMISSIONS.posCharge))return NextResponse.json({error:"You do not have permission to print receipts."},{status:403});
 let b:any;try{b=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 const invoiceId=typeof b.invoiceId==="string"?b.invoiceId:"",key=typeof b.idempotencyKey==="string"?b.idempotencyKey:"";
 if(!invoiceId||!key||key.length>160)return NextResponse.json({error:"Invoice and print request key are required."},{status:400});
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
  const [invoice]=await tx.select({id:invoices.id,invoiceNumber:invoices.invoiceNumber,branchId:invoices.branchId,customerId:invoices.customerId,status:invoices.status,subtotal:invoices.subtotal,discount:invoices.discount,tax:invoices.tax,total:invoices.total,issuedAt:invoices.issuedAt,branchName:branches.name,branchCode:branches.code,customerName:customers.fullName,customerPhone:customers.phone}).from(invoices).innerJoin(branches,eq(invoices.branchId,branches.id)).leftJoin(customers,eq(invoices.customerId,customers.id)).where(and(eq(invoices.id,invoiceId),eq(invoices.tenantId,a.tenant.id))).limit(1);
  if(!invoice||!a.branches.some(x=>x.id===invoice.branchId))throw new Error("INVOICE_NOT_FOUND");
  const items=await tx.select({name:invoiceItems.itemName,quantity:invoiceItems.quantity,unitPrice:invoiceItems.unitPrice,discount:invoiceItems.discount,tax:invoiceItems.tax,lineTotal:invoiceItems.lineTotal}).from(invoiceItems).where(and(eq(invoiceItems.invoiceId,invoice.id),eq(invoiceItems.tenantId,a.tenant.id)));
  const payload={documentType:"saloonos.receipt",version:1,invoice:{number:invoice.invoiceNumber,status:invoice.status,issuedAt:invoice.issuedAt.toISOString(),subtotal:invoice.subtotal,discount:invoice.discount,tax:invoice.tax,total:invoice.total},branch:{name:invoice.branchName,code:invoice.branchCode},customer:{name:invoice.customerName??"Walk-in customer",phone:invoice.customerPhone},items,currency:a.tenant.currency,tenant:{name:a.tenant.name,timezone:a.tenant.timezone}};
  const [existing]=await tx.select({id:printJobs.id,status:printJobs.status}).from(printJobs).where(and(eq(printJobs.tenantId,a.tenant.id),eq(printJobs.idempotencyKey,key))).limit(1);
  if(existing)return {job:existing,duplicate:true,payload};
  const [job]=await tx.insert(printJobs).values({tenantId:a.tenant.id,branchId:invoice.branchId,idempotencyKey:key,templateKey:"receipt.standard",templateVersion:1,payload,status:"queued"}).returning({id:printJobs.id,status:printJobs.status,createdAt:printJobs.createdAt});
  await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"print.receipt.queued",entityType:"print_job",entityId:job.id,metadata:{invoiceId:invoice.id,invoiceNumber:invoice.invoiceNumber}});
  return {job,duplicate:false,payload};
 });
 return NextResponse.json(result,{status:result.duplicate?200:201});
}
