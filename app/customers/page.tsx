import { requireTenantAccess } from "@/lib/tenant-access";
import CustomerWorkspace from "./customer-workspace";
export default async function Customers(){
 const access=await requireTenantAccess("customers:read");
 return <main className="content"><div style={{marginBottom:20}}><div className="eyebrow">RELATIONSHIP MANAGEMENT</div><h1 style={{fontSize:25,fontWeight:800,margin:"6px 0"}}>Customers</h1><span className="muted">Manage customer profiles and build a lasting service history.</span></div><CustomerWorkspace branches={access.branches}/></main>;
}
