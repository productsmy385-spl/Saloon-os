import { requireTenantAccess } from "@/lib/tenant-access";
import { WebsiteWorkspace } from "./website-workspace";

export const dynamic = "force-dynamic";

export default async function Website() {
  await requireTenantAccess("website:manage");
  return <WebsiteWorkspace />;
}
