import "dotenv/config";
import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "../db/client";
import { users } from "../db/schema";

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME ?? "Platform Administrator";
  if (!email || !password || password.length < 12) throw new Error("Set SEED_ADMIN_EMAIL and a SEED_ADMIN_PASSWORD of at least 12 characters.");
  const passwordHash = await hash(password, 12);
  const [existing] = await db.select({id:users.id}).from(users).where(eq(users.email,email)).limit(1);
  if (existing) {
    await db.update(users).set({fullName,passwordHash,platformAdmin:true,disabledAt:null}).where(eq(users.id,existing.id));
    console.log("Platform administrator updated.");
  } else {
    await db.insert(users).values({email,fullName,passwordHash,platformAdmin:true});
    console.log("Platform administrator created.");
  }
  process.exit(0);
}
main().catch(error=>{console.error(error);process.exit(1);});
