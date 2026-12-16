import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getTenantAccess } from "@/lib/tenant-access";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "SaloonOS | Salon operating system",
  description: "The operating system for modern salons.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const path = (await headers()).get("x-saloonos-path") ?? "";
  const isPublicPage = path === "/login" || path.startsWith("/book/");

  let user: { id: string; email: string; fullName: string; platformAdmin: boolean } | null = null;
  let tenant: { id: string; name: string; slug: string } | null = null;

  if (!isPublicPage) {
    try {
      user = await getCurrentUser();
    } catch {
      user = null;
    }
    if (!user) redirect("/login");
    try {
      const access = await getTenantAccess();
      if (access) {
        tenant = { id: access.tenant.id, name: access.tenant.name, slug: access.tenant.slug };
      }
    } catch {
      tenant = null;
    }
  }

  return (
    <html lang="en">
      <body>
        <AppShell user={user} tenant={tenant}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
