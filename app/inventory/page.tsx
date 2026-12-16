import {requireTenantAccess} from "@/lib/tenant-access";import InventoryWorkspace from "./inventory-workspace";
export default async function Inventory(){const access=await requireTenantAccess("inventory:manage");return <main className="content"><InventoryWorkspace branches={access.branches}/></main>}
