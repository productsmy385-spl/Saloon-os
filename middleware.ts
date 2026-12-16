import { NextRequest, NextResponse } from "next/server";
export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isPublic = path === "/login" || path.startsWith("/api/auth/") || path.startsWith("/_next/") || path === "/favicon.ico";
  if (!isPublic && !request.cookies.has("saloonos_session")) return NextResponse.redirect(new URL("/login", request.url));
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-saloonos-path", path);
  return NextResponse.next({ request: { headers: requestHeaders } });
}
export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
