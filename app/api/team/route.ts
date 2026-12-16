import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { and, asc, count, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, branches, memberships, users } from "@/db/schema";
import { getTenantAccess, tenantFeatureEnabled } from "@/lib/tenant-access";
import { hasPermission, PERMISSIONS } from "@/lib/permissions";
import { tenantLimit } from "@/lib/tenant-access";
export const runtime = "nodejs";
async function getAccess() {
  const a = await getTenantAccess();
  if (!a || !tenantFeatureEnabled(a,"staff")) return { error: NextResponse.json({error:"Salon access required."},{status:403}) };
  if (!hasPermission({tenantId:a.tenant.id,userId:a.user.id,role:a.membership.role,permissions:a.membership.permissions??[]},PERMISSIONS.staffManage))
    return { error: NextResponse.json({error:"Staff management permission required."},{status:403}) };
  return { a };
}
export async function GET() {
  const c = await getAccess(); if ("error" in c) return c.error; const {a}=c;
  const result = await db.transaction(async tx => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    const [bs,ss] = await Promise.all([
      tx.select().from(branches).where(eq(branches.tenantId,a.tenant.id)).orderBy(asc(branches.name)),
      tx.select({membershipId:memberships.id,userId:users.id,fullName:users.fullName,email:users.email,role:memberships.role,branchIds:memberships.branchIds}).from(memberships).innerJoin(users,eq(users.id,memberships.userId)).where(eq(memberships.tenantId,a.tenant.id)).orderBy(asc(users.fullName))
    ]);
    return {branches:bs,staff:ss};
  });
  return NextResponse.json(result);
}
export async function POST(req:NextRequest) {
  const c=await getAccess(); if("error" in c)return c.error; const {a}=c;
  let b:any; try{b=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
  return db.transaction(async tx=>{
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    if(b.type==="branch"){
      const cap=tenantLimit(a,"branches");
      if(cap!==null){const [usage]=await tx.select({value:count()}).from(branches).where(eq(branches.tenantId,a.tenant.id));if(Number(usage?.value??0)>=cap)return NextResponse.json({error:"Your plan allows up to "+cap+" branches. Upgrade your plan to add another branch.",code:"PLAN_LIMIT_EXCEEDED",limit:cap,resource:"branches"},{status:403});}
      const name=String(b.name??"").trim(),code=String(b.code??"").trim().toUpperCase();
      if(!name||!code)return NextResponse.json({error:"Branch name and code are required."},{status:400});
      const [row]=await tx.insert(branches).values({tenantId:a.tenant.id,name,code,phone:b.phone||null}).returning();
      await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"branch.created",entityType:"branch",entityId:row.id,metadata:{name,code}});
      return NextResponse.json({branch:row},{status:201});
    }
    if(b.type==="staff"){
      const cap=tenantLimit(a,"staff");
      if(cap!==null){const [usage]=await tx.select({value:count()}).from(memberships).where(and(eq(memberships.tenantId,a.tenant.id),ne(memberships.role,"owner")));if(Number(usage?.value??0)>=cap)return NextResponse.json({error:"Your plan allows up to "+cap+" staff members. Upgrade your plan to add another staff member.",code:"PLAN_LIMIT_EXCEEDED",limit:cap,resource:"staff"},{status:403});}
      const fullName=String(b.fullName??"").trim(),email=String(b.email??"").trim().toLowerCase(),role=b.role;
      if(!fullName||!email||!["admin","manager","receptionist","stylist","accountant"].includes(role))return NextResponse.json({error:"Name, email and valid role are required."},{status:400});
      const branchIds=Array.isArray(b.branchIds)?b.branchIds.filter((x:any)=>typeof x==="string"):[];
      const valid=branchIds.length?await tx.select({id:branches.id}).from(branches).where(and(eq(branches.tenantId,a.tenant.id),sql`${branches.id} = any(array[${sql.join(branchIds.map((x:string)=>sql`${x}::uuid`),sql`,`)}]::uuid[])`)):[];
      if(valid.length!==branchIds.length)return NextResponse.json({error:"Invalid branch selection."},{status:400});
      const initialPassword = typeof b.password === "string" ? b.password : "";
      if (initialPassword && initialPassword.length < 10) return NextResponse.json({ error: "Initial password must be at least 10 characters." }, { status: 400 });
      const passwordHash = initialPassword ? await hash(initialPassword, 12) : null;
      let [u]=await tx.select().from(users).where(eq(users.email,email)).limit(1);
      if(!u)[u]=await tx.insert(users).values({fullName,email,passwordHash}).returning();
      else if(passwordHash && !u.passwordHash) await tx.update(users).set({passwordHash}).where(eq(users.id,u.id));
      const [old]=await tx.select().from(memberships).where(and(eq(memberships.tenantId,a.tenant.id),eq(memberships.userId,u.id))).limit(1);
      if(old)return NextResponse.json({error:"User already belongs to this salon."},{status:409});
      const [m]=await tx.insert(memberships).values({tenantId:a.tenant.id,userId:u.id,role,branchIds,permissions:[]}).returning();
      await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"staff.added",entityType:"membership",entityId:m.id,metadata:{email,role}});
      return NextResponse.json({staff:m,message:passwordHash?"Staff member created with login access.":"Membership created."},{status:201});
    }
    return NextResponse.json({error:"Unknown record type."},{status:400});
  });
}

export async function PATCH(req: NextRequest) {
  const c = await getAccess();
  if ("error" in c) return c.error;
  const { a } = c;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }

  const membershipId = typeof b.membershipId === "string" ? b.membershipId : "";
  const role = typeof b.role === "string" ? b.role : undefined;
  const branchIds = Array.isArray(b.branchIds) ? b.branchIds.filter((x): x is string => typeof x === "string") : undefined;
  if (!membershipId) return NextResponse.json({ error: "membershipId is required." }, { status: 400 });
  if (role && !["owner", "admin", "manager", "receptionist", "stylist", "accountant"].includes(role)) {
    return NextResponse.json({ error: "Invalid role." }, { status: 400 });
  }

  const updated = await db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.tenant_id', ${a.tenant.id}, true)`);
    const updates: Record<string, unknown> = {};
    if (role) updates.role = role;
    if (branchIds) updates.branchIds = branchIds;
    const [row] = await tx.update(memberships).set(updates).where(and(eq(memberships.id, membershipId), eq(memberships.tenantId, a.tenant.id))).returning();
    if (row) {
      await tx.insert(auditLogs).values({ tenantId: a.tenant.id, actorUserId: a.user.id, action: "staff.updated", entityType: "membership", entityId: row.id, metadata: updates });
    }
    return row;
  });

  if (!updated) return NextResponse.json({ error: "Staff membership not found." }, { status: 404 });
  return NextResponse.json({ staff: updated });
}
