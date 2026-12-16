import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/db/client";
import { auditLogs, branches, customers, invoiceItems, invoices, payments, services } from "@/db/schema";
import { getTenantAccess, tenantFeatureEnabled } from "@/lib/tenant-access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";

export const runtime = "nodejs";
const member = (a:any) => ({tenantId:a.tenant.id,userId:a.user.id,role:a.membership.role,permissions:a.membership.permissions??[]});
const money = (n:number) => Math.round((n + Number.EPSILON) * 100) / 100;

export async function GET(request: NextRequest) {
  const a = await getTenantAccess();
  if (!a || !tenantFeatureEnabled(a,"pointOfSale") || !hasPermission(member(a), PERMISSIONS.posRead)) return NextResponse.json({error:"POS access required."},{status:403});
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit") ?? 30),1),100);
  const data = await db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    const branchIds = a.branches.map(b=>b.id);
    const [serviceRows,customerRows,invoiceRows] = await Promise.all([
      tx.select({id:services.id,name:services.name,category:services.category,durationMinutes:services.durationMinutes,price:services.price}).from(services).where(and(eq(services.tenantId,a.tenant.id),eq(services.active,true))),
      tx.select({id:customers.id,fullName:customers.fullName,phone:customers.phone}).from(customers).where(eq(customers.tenantId,a.tenant.id)).orderBy(desc(customers.createdAt)).limit(200),
      tx.select({id:invoices.id,invoiceNumber:invoices.invoiceNumber,status:invoices.status,total:invoices.total,issuedAt:invoices.issuedAt,customerId:invoices.customerId}).from(invoices).where(and(eq(invoices.tenantId,a.tenant.id),branchIds.length?inArray(invoices.branchId,branchIds):undefined)).orderBy(desc(invoices.issuedAt)).limit(limit)
    ]);
    return {services:serviceRows,customers:customerRows,invoices:invoiceRows,branches:a.branches,currency:a.tenant.currency};
  });
  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const a = await getTenantAccess();
  if (!a || !tenantFeatureEnabled(a,"pointOfSale") || !hasPermission(member(a), PERMISSIONS.posCharge)) return NextResponse.json({error:"You do not have permission to charge bills."},{status:403});
  let body:any; try { body=await request.json(); } catch { return NextResponse.json({error:"Invalid JSON body."},{status:400}); }
  const branchId=typeof body.branchId==="string"?body.branchId:"";
  const customerId=typeof body.customerId==="string"&&body.customerId?body.customerId:null;
  const key=typeof body.idempotencyKey==="string"?body.idempotencyKey:"";
  const rawItems=Array.isArray(body.items)?body.items:[];
  if(!key||key.length>160||!branchId||!a.branches.some(b=>b.id===branchId)||rawItems.length<1||rawItems.length>50) return NextResponse.json({error:"Select an available branch and at least one service."},{status:400});
  const discountInput=Number(body.discount??0), taxRate=Number(body.taxRate??0);
  if(!Number.isFinite(discountInput)||discountInput<0||!Number.isFinite(taxRate)||taxRate<0||taxRate>100) return NextResponse.json({error:"Invalid discount or tax rate."},{status:400});
  const paymentAmount=Number(body.paymentAmount??0), method=String(body.paymentMethod??"cash");
  if(!Number.isFinite(paymentAmount)||paymentAmount<0||!["cash","upi","card","bank_transfer","other"].includes(method)) return NextResponse.json({error:"Invalid payment details."},{status:400});
  try {
    const result=await db.transaction(async tx=>{
      await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
      const [existing]=await tx.select({id:invoices.id,invoiceNumber:invoices.invoiceNumber,status:invoices.status,total:invoices.total}).from(invoices).where(and(eq(invoices.tenantId,a.tenant.id),eq(invoices.idempotencyKey,key))).limit(1);
      if(existing) return {duplicate:true,invoice:existing};
      if(customerId){const [customer]=await tx.select({id:customers.id}).from(customers).where(and(eq(customers.id,customerId),eq(customers.tenantId,a.tenant.id))).limit(1);if(!customer)throw new Error("CUSTOMER_NOT_FOUND");}
      const ids=[...new Set(rawItems.map((i:any)=>String(i.serviceId??"")))];
      if(ids.some(id=>!id)||ids.length!==rawItems.length) throw new Error("INVALID_ITEMS");
      const serviceRows=await tx.select({id:services.id,name:services.name,price:services.price}).from(services).where(and(eq(services.tenantId,a.tenant.id),eq(services.active,true),inArray(services.id,ids)));
      if(serviceRows.length!==ids.length)throw new Error("SERVICE_NOT_FOUND");
      const byId=new Map(serviceRows.map(s=>[s.id,s]));
      const lines=rawItems.map((item:any)=>{const service=byId.get(String(item.serviceId));const quantity=Number(item.quantity);if(!Number.isInteger(quantity)||quantity<1||quantity>100)throw new Error("INVALID_QUANTITY");const unit=Number(service!.price);return {serviceId:service!.id,itemName:service!.name,quantity,unitPrice:unit,base:money(unit*quantity)};});
      const subtotal=money(lines.reduce((sum,l)=>sum+l.base,0));
      if(discountInput>subtotal)throw new Error("DISCOUNT_EXCEEDS_SUBTOTAL");
      const discount=money(discountInput), taxable=money(subtotal-discount), tax=money(taxable*taxRate/100), total=money(taxable+tax);
      if(paymentAmount>total)throw new Error("PAYMENT_EXCEEDS_TOTAL");
      const invoiceNumber="SAL-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+randomUUID().slice(0,8).toUpperCase();
      const status=paymentAmount===0?"pending":paymentAmount>=total?"paid":"partially_paid";
      const [invoice]=await tx.insert(invoices).values({tenantId:a.tenant.id,branchId,customerId,invoiceNumber,idempotencyKey:key,status,subtotal:subtotal.toFixed(2),discount:discount.toFixed(2),tax:tax.toFixed(2),total:total.toFixed(2)}).returning();
      await tx.insert(invoiceItems).values(lines.map(l=>({tenantId:a.tenant.id,invoiceId:invoice.id,serviceId:l.serviceId,itemName:l.itemName,quantity:l.quantity,unitPrice:l.unitPrice.toFixed(2),discount:"0.00",tax:money((l.base/subtotal||0)*tax).toFixed(2),lineTotal:money(l.base+(l.base/subtotal||0)*tax).toFixed(2)})));
      if(paymentAmount>0) await tx.insert(payments).values({tenantId:a.tenant.id,invoiceId:invoice.id,idempotencyKey:key+":payment",method,amount:paymentAmount.toFixed(2),reference:typeof body.paymentReference==="string"?body.paymentReference.slice(0,180):null});
      await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"invoice.created",entityType:"invoice",entityId:invoice.id,metadata:{invoiceNumber,total,status,itemCount:lines.length,paymentAmount}});
      return {duplicate:false,invoice,items:lines.map(l=>({name:l.itemName,quantity:l.quantity,unitPrice:l.unitPrice,lineTotal:l.base})),paymentAmount};
    });
    return NextResponse.json(result,{status:result.duplicate?200:201});
  } catch(error) {
    const message=error instanceof Error?error.message:"UNKNOWN";
    const errors:Record<string,string>={CUSTOMER_NOT_FOUND:"Customer not found.",INVALID_ITEMS:"Select valid services without duplicates.",SERVICE_NOT_FOUND:"One or more services are unavailable.",INVALID_QUANTITY:"Quantity must be a whole number from 1 to 100.",DISCOUNT_EXCEEDS_SUBTOTAL:"Discount cannot exceed the subtotal.",PAYMENT_EXCEEDS_TOTAL:"Payment cannot exceed the invoice total."};
    return NextResponse.json({error:errors[message]??"Unable to create invoice."},{status:errors[message]?400:500});
  }
}
