import { requirePlatformAdmin } from "@/lib/tenant-access";
import { PlatformWorkspace } from "./platform-workspace";
export default async function Platform(){ await requirePlatformAdmin(); return <PlatformWorkspace/>; }
