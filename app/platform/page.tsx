import { requirePlatformAdmin } from "@/lib/tenant-access";
import { PlatformWorkspace } from "./platform-workspace";

export const dynamic = "force-dynamic";

export default async function PlatformPage() {
  await requirePlatformAdmin();
  return <PlatformWorkspace />;
}
