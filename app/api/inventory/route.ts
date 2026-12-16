import {NextRequest,NextResponse} from "next/server";
import {and,desc,eq,ilike,or,sql} from "drizzle-orm";
import {db} from "@/db/client";
import {auditLogs,branches,inventoryProducts,inventorySuppliers,stockBalances,stockMovements} from "@/db/schema";
import {getTenantAccess,tenantFeatureEnabled} from "@/lib/tenant-access";
import {hasPermission,PERMISSIONS} from "@/lib/permissions";
export const runtime="nodejs";
function can(a:any){return tenantFeatureEnabled(a,"inventory")&&hasPermission({tenantId:a.tenant.id,userId:a.user.id,role:a.membership.role,permissions:a.membership.permissions??[]},PERMISSIONS.inventoryManage)}
export async function GET(req:NextRequest){
 const a=await getTenantAccess();if(!a||!can(a))return NextResponse.json({error:"Inventory access required."},{status:403});
 const q=(req.nextUrl.searchParams.get("q")??"").trim().slice(0,100);
 const data=await db.transaction(async tx=>{await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
 const products=await tx.select().from(inventoryProducts).where(and(eq(inventoryProducts.tenantId,a.tenant.id),q?or(ilike(inventoryProducts.name,`%${q}%`),ilike(inventoryProducts.sku,`%${q}%`)):undefined)).orderBy(desc(inventoryProducts.createdAt)).limit(300);
 const suppliers=await tx.select().from(inventorySuppliers).where(eq(inventorySuppliers.tenantId,a.tenant.id)).orderBy(inventorySuppliers.name);
 const stocks=await tx.select({id:stockBalances.id,branchId:stockBalances.branchId,productId:stockBalances.productId,quantity:stockBalances.quantity,productName:inventoryProducts.name,sku:inventoryProducts.sku,unit:inventoryProducts.unit,reorderLevel:inventoryProducts.reorderLevel,branchName:branches.name}).from(stockBalances).innerJoin(inventoryProducts,eq(stockBalances.productId,inventoryProducts.id)).innerJoin(branches,eq(stockBalances.branchId,branches.id)).where(eq(stockBalances.tenantId,a.tenant.id));
 const movements=await tx.select({id:stockMovements.id,movementType:stockMovements.movementType,quantity:stockMovements.quantity,unitCost:stockMovements.unitCost,notes:stockMovements.notes,createdAt:stockMovements.createdAt,productName:inventoryProducts.name,branchId:stockMovements.branchId}).from(stockMovements).innerJoin(inventoryProducts,eq(stockMovements.productId,inventoryProducts.id)).where(eq(stockMovements.tenantId,a.tenant.id)).orderBy(desc(stockMovements.createdAt)).limit(100);
 return {products,suppliers,stocks,movements,branches:a.branches};});
 return NextResponse.json(data);
}
export async function POST(req:NextRequest){
 const a=await getTenantAccess();if(!a||!can(a))return NextResponse.json({error:"Inventory access required."},{status:403});
 let b:any;try{b=await req.json()}catch{return NextResponse.json({error:"Invalid JSON."},{status:400})}
 if(!["product","supplier","adjustment"].includes(b.type))return NextResponse.json({error:"Unsupported inventory operation."},{status:400});
 const result=await db.transaction(async tx=>{await tx.execute(sql`select set_config('app.tenant_id',${a.tenant.id},true)`);
 if(b.type==="product"){const name=String(b.name??"").trim();const cost=Number(b.costPrice??0),price=Number(b.sellingPrice??0),reorder=Number(b.reorderLevel??0);if(!name||name.length>180||![cost,price,reorder].every(x=>Number.isFinite(x)&&x>=0))throw new Error("Enter a valid product name and non-negative prices.");const [p]=await tx.insert(inventoryProducts).values({tenantId:a.tenant.id,name,sku:String(b.sku??"").trim()||null,category:String(b.category??"").trim()||null,unit:String(b.unit??"pcs").trim().slice(0,30),costPrice:cost.toFixed(2),sellingPrice:price.toFixed(2),reorderLevel:reorder.toFixed(3)}).returning();await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"inventory.product.created",entityType:"inventory_product",entityId:p.id});return p;}
 if(b.type==="supplier"){const name=String(b.name??"").trim();if(!name||name.length>180)throw new Error("Supplier name is required.");const [s]=await tx.insert(inventorySuppliers).values({tenantId:a.tenant.id,name,phone:String(b.phone??"").trim()||null,email:String(b.email??"").trim()||null,gstin:String(b.gstin??"").trim()||null,address:String(b.address??"").trim()||null}).returning();await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"inventory.supplier.created",entityType:"inventory_supplier",entityId:s.id});return s;}
 const branchId=String(b.branchId??"");const productId=String(b.productId??"");const qty=Number(b.quantity);if(!a.branches.some(x=>x.id===branchId)||!Number.isFinite(qty)||qty===0||Math.abs(qty)>1000000)throw new Error("Select a valid branch and non-zero quantity.");const [product]=await tx.select().from(inventoryProducts).where(and(eq(inventoryProducts.id,productId),eq(inventoryProducts.tenantId,a.tenant.id))).limit(1);if(!product)throw new Error("Product not found.");const [balance]=await tx.insert(stockBalances).values({tenantId:a.tenant.id,branchId,productId,quantity:qty.toFixed(3)}).onConflictDoUpdate({target:[stockBalances.tenantId,stockBalances.branchId,stockBalances.productId],set:{quantity:sql`stock_balances.quantity + ${qty.toFixed(3)}::numeric`,updatedAt:new Date()},setWhere:sql`stock_balances.quantity + ${qty.toFixed(3)}::numeric >= 0`}).returning();if(!balance)throw new Error("Insufficient stock. Stock cannot become negative.");await tx.insert(stockMovements).values({tenantId:a.tenant.id,branchId,productId,movementType:qty>0?"adjustment_in":"adjustment_out",quantity:qty.toFixed(3),notes:String(b.notes??"Manual stock adjustment").slice(0,1000),createdBy:a.user.id});await tx.insert(auditLogs).values({tenantId:a.tenant.id,actorUserId:a.user.id,action:"inventory.stock.adjusted",entityType:"stock_balance",entityId:balance.id,metadata:{quantity:qty}});return balance;
 });
 return NextResponse.json({result},{status:201});
}
