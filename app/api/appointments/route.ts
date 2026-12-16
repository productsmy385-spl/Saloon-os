import { NextRequest,NextResponse } from "next/server";
import { and,asc,desc,eq,gt,lt,ne,or,sql } from "drizzle-orm";
import { db } from "@/db/client";
import { appointments,appointmentStatusHistory,auditLogs,branches,customers,memberships,services,users } from "@/db/schema";
import { getTenantAccess, tenantFeatureEnabled } from "@/lib/tenant-access";
import { hasPermission,PERMISSIONS } from "@/lib/permissions";
export const runtime="nodejs";
function permitted(a:Awaited<ReturnType<typeof getTenantAccess>>,p:typeof PERMISSIONS.appointmentsRead|typeof PERMISSIONS.appointmentsWrite){return !!a&&tenantFeatureEnabled(a,"appointments")&&hasPermission({tenantId:a.tenant.id,userId:a.user.id,role:a.membership.role,permissions:a.membership.permissions??[]},p);}
export async function GET(req:NextRequest){
 const a=await getTenantAccess();if(!a)return NextResponse.json({error:"Salon access required."},{status:403});
 if(!permitted(a,PERMISSIONS.appointmentsRead))return NextResponse.json({error:"Permission denied."},{status:403});
 const from=req.nextUrl.searchParams.get("from");const to=req.nextUrl.searchParams.get("to");
 const start=from&&Number.isFinite(Date.parse(from))?new Date(from):new Date(new Date().setHours(0,0,0,0));
 const end=to&&Number.isFinite(Date.parse(to))?new Date(to):new Date(start.getTime()+86400000);
 const data=await db.transaction(async tx=>{
  await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
  const list=await tx.select({id:appointments.id,startsAt:appointments.startsAt,endsAt:appointments.endsAt,status:appointments.status,notes:appointments.notes,customerName:customers.fullName,customerPhone:customers.phone,serviceName:services.name,servicePrice:services.price,stylistName:users.fullName,branchName:branches.name,branchId:appointments.branchId,customerId:appointments.customerId,serviceId:appointments.serviceId,stylistId:appointments.stylistId})
   .from(appointments).innerJoin(customers,eq(customers.id,appointments.customerId)).leftJoin(services,eq(services.id,appointments.serviceId)).leftJoin(users,eq(users.id,appointments.stylistId)).innerJoin(branches,eq(branches.id,appointments.branchId))
   .where(and(eq(appointments.tenantId,a.tenant.id),lt(appointments.startsAt,end),gt(appointments.endsAt,start),a.branches.length?or(...a.branches.map(b=>eq(appointments.branchId,b.id))):undefined))
   .orderBy(asc(appointments.startsAt));
  const [customerRows,serviceRows,staffRows]=await Promise.all([
   tx.select({id:customers.id,name:customers.fullName,phone:customers.phone}).from(customers).where(eq(customers.tenantId,a.tenant.id)).orderBy(asc(customers.fullName)).limit(500),
   tx.select({id:services.id,name:services.name,durationMinutes:services.durationMinutes,price:services.price}).from(services).where(and(eq(services.tenantId,a.tenant.id),eq(services.active,true))).orderBy(asc(services.name)),
   tx.select({id:users.id,name:users.fullName}).from(memberships).innerJoin(users,eq(users.id,memberships.userId)).where(and(eq(memberships.tenantId,a.tenant.id),eq(memberships.role,"stylist"))).orderBy(asc(users.fullName))
  ]);
  return {appointments:list,customers:customerRows,services:serviceRows,stylists:staffRows,branches:a.branches};
 });
 return NextResponse.json(data);
}
export async function POST(req:NextRequest){
 const a=await getTenantAccess();if(!a)return NextResponse.json({error:"Salon access required."},{status:403});
 if(!permitted(a,PERMISSIONS.appointmentsWrite))return NextResponse.json({error:"You cannot create appointments."},{status:403});
 let b:Record<string,unknown>;try{b=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 const customerId=typeof b.customerId==="string"?b.customerId:"",serviceId=typeof b.serviceId==="string"?b.serviceId:"",branchId=typeof b.branchId==="string"?b.branchId:"",stylistId=typeof b.stylistId==="string"&&b.stylistId?b.stylistId:null;
 const startsAt=new Date(typeof b.startsAt==="string"?b.startsAt:"");const notes=typeof b.notes==="string"?b.notes.trim().slice(0,2000):null;
 if(!customerId||!serviceId||!branchId||!Number.isFinite(startsAt.getTime()))return NextResponse.json({error:"Customer, service, branch and a valid start time are required."},{status:400});
 if(startsAt.getTime()<Date.now()-60000)return NextResponse.json({error:"Choose a future appointment time."},{status:400});
 const result=await db.transaction(async tx=>{
  await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
  const [customer]=await tx.select({id:customers.id}).from(customers).where(and(eq(customers.id,customerId),eq(customers.tenantId,a.tenant.id))).limit(1);
  const [service]=await tx.select({id:services.id,durationMinutes:services.durationMinutes,price:services.price}).from(services).where(and(eq(services.id,serviceId),eq(services.tenantId,a.tenant.id),eq(services.active,true))).limit(1);
  const [branch]=await tx.select({id:branches.id}).from(branches).where(and(eq(branches.id,branchId),eq(branches.tenantId,a.tenant.id),eq(branches.active,true))).limit(1);
  if(!customer||!service||!branch||!a.branches.some(x=>x.id===branchId))return {error:"Selected customer, service or branch is not available."} as const;
  if(stylistId){const [staff]=await tx.select({id:users.id}).from(memberships).innerJoin(users,eq(users.id,memberships.userId)).where(and(eq(memberships.tenantId,a.tenant.id),eq(memberships.userId,stylistId),eq(memberships.role,"stylist"))).limit(1);if(!staff)return {error:"Selected stylist is not part of this salon."} as const;}
  const endsAt=new Date(startsAt.getTime()+service.durationMinutes*60000);
  if(stylistId){
   const [conflict]=await tx.select({id:appointments.id}).from(appointments).where(and(eq(appointments.tenantId,a.tenant.id),eq(appointments.stylistId,stylistId),ne(appointments.status,"cancelled"),ne(appointments.status,"no_show"),lt(appointments.startsAt,endsAt),gt(appointments.endsAt,startsAt))).limit(1);
   if(conflict)return {error:"This stylist already has an appointment during that time. Choose another time or stylist."} as const;
  }
  const [created]=await tx.insert(appointments).values({tenantId:a.tenant.id,branchId,customerId,serviceId,stylistId,status:"confirmed",startsAt,endsAt,source:"frontdesk",notes}).returning({id:appointments.id,startsAt:appointments.startsAt,endsAt:appointments.endsAt,status:appointments.status});
  await tx.insert(appointmentStatusHistory).values({tenantId:a.tenant.id,appointmentId:created.id,fromStatus:null,toStatus:"confirmed",changedBy:a.user.id,notes:"Booked at frontdesk"});
  await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"appointment.created",entityType:"appointment",entityId:created.id,metadata:{customerId,serviceId,stylistId,branchId}});
  return {appointment:created} as const;
 });
 if("error" in result)return NextResponse.json({error:result.error},{status:409});
 return NextResponse.json(result,{status:201});
}
export async function PATCH(req:NextRequest){
 const a=await getTenantAccess();if(!a)return NextResponse.json({error:"Salon access required."},{status:403});
 if(!permitted(a,PERMISSIONS.appointmentsWrite))return NextResponse.json({error:"Permission denied."},{status:403});
 let b:Record<string,unknown>;try{b=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 const id=typeof b.id==="string"?b.id:"";const status=b.status;
 const allowed=["requested","confirmed","checked_in","in_service","completed","cancelled","no_show"];
 if(!id||typeof status!=="string"||!allowed.includes(status))return NextResponse.json({error:"A valid appointment and status are required."},{status:400});
 const updated=await db.transaction(async tx=>{
  await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
  const [existing]=await tx.select({id:appointments.id,status:appointments.status}).from(appointments).where(and(eq(appointments.id,id),eq(appointments.tenantId,a.tenant.id),a.branches.length?or(...a.branches.map(x=>eq(appointments.branchId,x.id))):undefined)).limit(1);
  if(!existing)return null;
  const [row]=await tx.update(appointments).set({status:status as typeof appointments.$inferInsert.status}).where(and(eq(appointments.id,id),eq(appointments.tenantId,a.tenant.id))).returning({id:appointments.id,status:appointments.status});
  if(row){
   await tx.insert(appointmentStatusHistory).values({tenantId:a.tenant.id,appointmentId:id,fromStatus:existing.status,toStatus:row.status,changedBy:a.user.id});
   await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"appointment.status_changed",entityType:"appointment",entityId:id,metadata:{from:existing.status,to:status}});
  }
  return row;
 });
 if(!updated)return NextResponse.json({error:"Appointment not found."},{status:404});
 return NextResponse.json({appointment:updated});
}
