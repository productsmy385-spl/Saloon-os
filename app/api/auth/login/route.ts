import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    if (!process.env.DATABASE_URL) {
      console.error("[auth/login] DATABASE_URL is not configured.");
      return NextResponse.json({ error: "Sign-in service is not configured. Please contact the platform administrator." }, { status: 503 });
    }
    let body: unknown;
    try { body = await request.json(); } catch {
      return NextResponse.json({ error: "Invalid sign-in request." }, { status: 400 });
    }
    const input = body as { email?: unknown; password?: unknown };
    const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
    const password = typeof input.password === "string" ? input.password : "";
    if (!email || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 200) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }
    const [user] = await db.select({ id: users.id, passwordHash: users.passwordHash, disabledAt: users.disabledAt })
      .from(users).where(eq(users.email, email)).limit(1);
    if (!user || user.disabledAt || !user.passwordHash || !(await compare(password, user.passwordHash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    await createSession(user.id);
    return NextResponse.json({ ok: true, redirectTo: user.id ? (await db.select({platformAdmin:users.platformAdmin}).from(users).where(eq(users.id,user.id)).limit(1))[0]?.platformAdmin ? "/platform" : "/" : "/" });
  } catch (error) {
    console.error("[auth/login] Sign-in request failed:", error);
    return NextResponse.json({ error: "The sign-in service could not reach its database. Check the deployment DATABASE_URL and database availability." }, { status: 503 });
  }
}
