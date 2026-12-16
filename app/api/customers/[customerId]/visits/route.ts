import {NextRequest,NextResponse} from "next/server";
import {and,desc,eq,sql} from "drizzle-orm";
import {db} from "@/db/client";
import {auditLogs,branches,customers,serviceVisits,users} from "@/db/schema";
import {getTenantAccess} from "@/lib/tenant-access";
import {hasPermission,PERMISSIONS} from "@/lib/permissions";
export const runtime="nodejs";
const member=(a:any)=>({tenantId:a.tenant.id,userId:a.user.id,role:a.membership.role,permissions:a.membership.permissions??[]});
export async function GET(_request:NextRequest,{params}:{params:Promise<{customerId:string}>}){
 const a=await getTenantAccess();if(!a||!hasPermission(member(a),PERMISSIONS.customersRead))return NextResponse.json({error:"Customer access required."},{status:403});
 const {customerId}=await params;
 const rows=await db.transaction(async tx=>{await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
 const [customer]=await tx.select({id:customers.id,fullName:customers.fullName,phone:customers.phone,allergyNotes:customers.allergyNotes,preferences:customers.preferences,consentPhotos:customers.consentPhotos}).from(customers).where(and(eq(customers.id,customerId),eq(customers.tenantId,a.tenant.id))).limit(1);
 if(!customer)return null;
 const visits=await tx.select({id:serviceVisits.id,visitAt:serviceVisits.visitAt,branchId:serviceVisits.branchId,branchName:branches.name,stylistId:serviceVisits.stylistId,stylistName:users.fullName,haircutStyle:serviceVisits.haircutStyle,hairLength:serviceVisits.hairLength,techniqueNotes:serviceVisits.techniqueNotes,colourBrand:serviceVisits.colourBrand,colourShade:serviceVisits.colourShade,colourFormula:serviceVisits.colourFormula,developer:serviceVisits.developer,processingMinutes:serviceVisits.processingMinutes,productsUsed:serviceVisits.productsUsed,customerFeedback:serviceVisits.customerFeedback}).from(serviceVisits).leftJoin(branches,eq(serviceVisits.branchId,branches.id)).leftJoin(users,eq(serviceVisits.stylistId,users.id)).where(and(eq(serviceVisits.tenantId,a.tenant.id),eq(serviceVisits.customerId,customerId))).orderBy(desc(serviceVisits.visitAt)).limit(100);
 return {customer,visits};});
 if(!rows)return NextResponse.json({error:"Customer not found."},{status:404});
 return NextResponse.json(rows);
}
export async function POST(request:NextRequest,{params}:{params:Promise<{customerId:string}>}){
 const a=await getTenantAccess();if(!a||!hasPermission(member(a),PERMISSIONS.customersWrite))return NextResponse.json({error:"You do not have permission to add service history."},{status:403});
 const {customerId}=await params;let body:any;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 const branchId=String(body.branchId??"");if(!a.branches.some(b=>b.id===branchId))return NextResponse.json({error:"Select an available branch."},{status:400});
 const textFields=["haircutStyle","hairLength","techniqueNotes","colourBrand","colourShade","colourFormula","developer","customerFeedback"] as const;
 const values:any={};for(const k of textFields){const v=typeof body[k]==="string"?body[k].trim():"";if(v.length>4000)return NextResponse.json({error:"One of the notes is too long."},{status:400});values[k]=v||null;}
 const processing=body.processingMinutes==null||body.processingMinutes===""?null:Number(body.processingMinutes);
 if(processing!==null&&(!Number.isInteger(processing)||processing<0||processing>600))return NextResponse.json({error:"Processing time must be between 0 and 600 minutes."},{status:400});
 const products=Array.isArray(body.productsUsed)?body.productsUsed.slice(0,30).map((x:any)=>({name:String(x.name??"").trim().slice(0,120),quantity:String(x.quantity??"").trim().slice(0,80)})).filter((x:any)=>x.name):[];
 const [created]=await db.transaction(async tx=>{await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
 const [customer]=await tx.select({id:customers.id}).from(customers).where(and(eq(customers.id,customerId),eq(customers.tenantId,a.tenant.id))).limit(1);if(!customer)throw new Error("CUSTOMER_NOT_FOUND");
 const result=await tx.insert(serviceVisits).values({tenantId:a.tenant.id,customerId,branchId,stylistId:a.user.id,...values,processingMinutes:processing,productsUsed:products}).returning({id:serviceVisits.id,visitAt:serviceVisits.visitAt});
 await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"customer.service_visit.created",entityType:"service_visit",entityId:result[0].id,metadata:{customerId,branchId}});
 return result;});
 return NextResponse.json({visit:created},{status:201});
}
