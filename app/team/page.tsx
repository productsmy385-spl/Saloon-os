import { requireTenantAccess } from "@/lib/tenant-access";
import TeamWorkspace from "./team-workspace";
export default async function Team(){await requireTenantAccess("staff:manage");return <TeamWorkspace/>}