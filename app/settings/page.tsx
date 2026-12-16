import { requireTenantAccess } from "@/lib/tenant-access";
import { SettingsWorkspace } from "./settings-workspace";

export const dynamic = "force-dynamic";

export default async function Settings() {
  await requireTenantAccess("salon:manage");
  return <SettingsWorkspace />;
}
