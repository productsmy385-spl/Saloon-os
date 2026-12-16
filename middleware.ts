import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isPublic =
    path === "/login" ||
    path === "/api/health" ||
    path.startsWith("/book/") ||
    path.startsWith("/api/public/") ||
    path.startsWith("/api/auth/") ||
    path.startsWith("/api/print/agent/") ||
    path.startsWith("/_next/") ||
    path === "/favicon.ico";

  if (!isPublic && !request.cookies.has("saloonos_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const headers = new Headers(request.headers);
  headers.set("x-saloonos-path", path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
