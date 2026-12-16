import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = { title: "SaloonOS | Salon operating system", description: "The operating system for modern salons." };

export default async function RootLayout({children}:{children:React.ReactNode}) {
  const path = (await headers()).get("x-saloonos-path");
  if (path !== "/login") {
    const user = await getCurrentUser();
    if (!user) redirect("/login");
  }
  return <html lang="en"><body><AppShell>{children}</AppShell></body></html>;
}