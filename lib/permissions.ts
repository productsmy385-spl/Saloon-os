export const PERMISSIONS = {
  salonRead: "salon:read", salonManage: "salon:manage",
  customersRead: "customers:read", customersWrite: "customers:write",
  appointmentsRead: "appointments:read", appointmentsWrite: "appointments:write",
  posRead: "pos:read", posCharge: "pos:charge", refundsApprove: "pos:refund",
  reportsRead: "reports:read", staffManage: "staff:manage",
  inventoryManage: "inventory:manage", websiteManage: "website:manage",
  printManage: "print:manage", auditRead: "audit:read"
} as const;
export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];
export type AuthenticatedMembership = { tenantId: string; userId: string; role: string; permissions: string[] };
export function hasPermission(member: AuthenticatedMembership, permission: Permission): boolean {
  if (member.role === "owner") return true;
  return member.permissions.includes(permission);
}
