import { requireTenantAccess } from "@/lib/tenant-access";
import PosWorkspace from "./pos-workspace";
export default async function POS(){const access=await requireTenantAccess("pos:read");return <PosWorkspace initialBranches={access.branches}/>;}
