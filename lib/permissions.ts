export const PERMISSIONS = {
  salonRead: "salon:read", salonManage: "salon:manage",
  customersRead: "customers:read", customersWrite: "customers:write",
  servicesRead: "services:read", servicesManage: "services:manage",
  appointmentsRead: "appointments:read", appointmentsWrite: "appointments:write",
  posRead: "pos:read", posCharge: "pos:charge", refundsApprove: "pos:refund",
  reportsRead: "reports:read", staffManage: "staff:manage",
  inventoryManage: "inventory:manage", websiteManage: "website:manage",
  printManage: "print:manage", auditRead: "audit:read"
} as const;
export type Permission = typeof PERMISSIONS[keyof typeof PERMISSIONS];
export type AuthenticatedMembership = { tenantId: string; userId: string; role: string; permissions: string[] };

const ROLE_DEFAULTS: Record<string, readonly Permission[]> = {
  owner: Object.values(PERMISSIONS),
  admin: Object.values(PERMISSIONS),
  manager: [PERMISSIONS.salonRead,PERMISSIONS.customersRead,PERMISSIONS.customersWrite,PERMISSIONS.servicesRead,PERMISSIONS.servicesManage,PERMISSIONS.appointmentsRead,PERMISSIONS.appointmentsWrite,PERMISSIONS.posRead,PERMISSIONS.posCharge,PERMISSIONS.reportsRead,PERMISSIONS.inventoryManage,PERMISSIONS.printManage],
  receptionist: [PERMISSIONS.salonRead,PERMISSIONS.customersRead,PERMISSIONS.customersWrite,PERMISSIONS.servicesRead,PERMISSIONS.appointmentsRead,PERMISSIONS.appointmentsWrite,PERMISSIONS.posRead,PERMISSIONS.posCharge,PERMISSIONS.printManage],
  stylist: [PERMISSIONS.salonRead,PERMISSIONS.customersRead,PERMISSIONS.servicesRead,PERMISSIONS.appointmentsRead,PERMISSIONS.printManage],
  accountant: [PERMISSIONS.salonRead,PERMISSIONS.posRead,PERMISSIONS.reportsRead,PERMISSIONS.refundsApprove]
};

export function hasPermission(member: AuthenticatedMembership, permission: Permission): boolean {
  if (member.role === "owner" || member.role === "admin") return true;
  return member.permissions.includes(permission) || (ROLE_DEFAULTS[member.role] ?? []).includes(permission);
}
