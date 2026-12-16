import type { ReactNode } from "react";
import { requireTenantAccess } from "@/lib/tenant-access";
export default async function WorkspaceLayout({children}:{children:ReactNode}) {
  await requireTenantAccess();
  return children;
}