import { NextResponse } from "next/server";
import { compare } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { auditLogs, users } from "@/db/schema";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 10;
const WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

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

    const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
    if (!checkRateLimit(`${ip}:${email}`)) {
      return NextResponse.json({ error: "Too many sign-in attempts. Please wait 5 minutes and try again." }, { status: 429 });
    }

    const [user] = await db.select({
      id: users.id,
      passwordHash: users.passwordHash,
      disabledAt: users.disabledAt,
      platformAdmin: users.platformAdmin,
    }).from(users).where(eq(users.email, email)).limit(1);

    if (user?.disabledAt) {
      return NextResponse.json({ error: "This account has been disabled. Contact your administrator." }, { status: 403 });
    }
    if (!user || !user.passwordHash || !(await compare(password, user.passwordHash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    await createSession(user.id);
    await db.insert(auditLogs).values({
      actorUserId: user.id,
      action: "auth.login",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip.slice(0, 64),
      metadata: { platformAdmin: user.platformAdmin },
    }).catch(() => {});

    return NextResponse.json({ ok: true, redirectTo: user.platformAdmin ? "/platform" : "/" });
  } catch (error) {
    console.error("[auth/login] Sign-in request failed:", error);
    return NextResponse.json({ error: "The sign-in service could not reach its database. Check the deployment DATABASE_URL and database availability." }, { status: 503 });
  }
}
