import {requireTenantAccess} from "@/lib/tenant-access";import ReportsWorkspace from "./reports-workspace";
export default async function Reports(){const access=await requireTenantAccess("reports:read");return <main className="content"><ReportsWorkspace branches={access.branches} currency={access.tenant.currency}/></main>}
