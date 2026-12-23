import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { hashPassword, verifyPassword } from "./hash";
import { clientKey, tooMany } from "./rate-limit";

export { hashPassword, verifyPassword } from "./hash";

/**
 * Member sign-in, kept apart from the admin sign-in on purpose: a different cookie, a different signing key
 * and a different claim inside, so a member's cookie can never be accepted as an admin's (or the other way round).
 * The cookie only says "this is member N until time T"; the member is looked up again on every request, so
 * suspending someone takes effect at once.
 */
const COOKIE = "nrmu_member";
const MAX_AGE = 14 * 24 * 60 * 60; // 14 days

const key = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET is not configured");
  return `${s}|member`;
};
const sign = (payload: string) => createHmac("sha256", key()).update(payload).digest("base64url");

export type Member = typeof schema.members.$inferSelect;

/** The signed "member N until time T" string: the website keeps it in a cookie, the mobile app sends it as a Bearer token. */
export function memberToken(memberId: number) {
  const payload = Buffer.from(JSON.stringify({ mid: memberId, aud: "member", exp: Date.now() + MAX_AGE * 1000 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export async function startMemberSession(memberId: number) {
  (await cookies()).set(COOKIE, memberToken(memberId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endMemberSession() {
  (await cookies()).delete(COOKIE);
}

/** The signed-in member, or null. Only an active membership counts. */
export async function getMember(): Promise<Member | null> {
  const token = (await cookies()).get(COOKIE)?.value ?? (await headers()).get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const good = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (good.length !== given.length || !timingSafeEqual(good, given)) return null;
  let data: { mid?: number; aud?: string; exp?: number };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
  await connection(); // the expiry check reads the clock, which must happen at request time
  if (data.aud !== "member" || !data.mid || !data.exp || data.exp < Date.now()) return null;
  const [m] = await getDb().select().from(schema.members).where(eq(schema.members.id, data.mid)).limit(1);
  return m && m.status === "active" ? m : null;
}

export async function requireMember(lang: string): Promise<Member> {
  const m = await getMember();
  if (!m) redirect(`/${lang}/member/login`);
  return m;
}

const MAX_ATTEMPTS = 5;
export const normMobile = (v: string) => v.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, "");

// A password is checked even when the number is unknown, so the answer takes the same time and a stranger cannot tell which numbers are registered.
let dummy: Promise<string> | null = null;
const dummyHash = () => (dummy ??= hashPassword("not-a-real-password"));

export type SignInError = "memLoginWrong" | "errLimit" | "memLoginLocked" | "memLoginPending" | "memLoginInactive";

/** Checks a mobile number and password, with the limits and the lock-out. The website and the mobile app both sign in through this. */
export async function signIn(mobile: string, password: string): Promise<{ error: SignInError } | { member: Member }> {
  if (!mobile || !password) return { error: "memLoginWrong" };

  if (await tooMany("mlogin-ip", await clientKey(), 30, 600)) return { error: "errLimit" };
  const who = createHash("sha256").update(mobile).digest("hex").slice(0, 16);
  if (await tooMany("mlogin-mobile", who, 10, 900)) return { error: "memLoginLocked" };

  const db = getDb();
  const [m] = await db.select().from(schema.members).where(eq(schema.members.mobile, mobile)).limit(1);
  if (m?.lockedUntil && m.lockedUntil > new Date()) {
    await verifyPassword(password, m.passwordHash);
    return { error: "memLoginLocked" };
  }

  const ok = (await verifyPassword(password, m?.passwordHash ?? (await dummyHash()))) && Boolean(m);
  if (!ok || !m) {
    if (m) {
      const attempts = m.failedAttempts + 1;
      await db
        .update(schema.members)
        .set({ failedAttempts: attempts >= MAX_ATTEMPTS ? 0 : attempts, lockedUntil: attempts >= MAX_ATTEMPTS ? sql`now() + interval '15 minutes'` : null })
        .where(eq(schema.members.id, m.id));
    }
    return { error: "memLoginWrong" };
  }

  // The password is right; only now say what state the membership is in.
  if (m.status === "pending") return { error: "memLoginPending" };
  if (m.status !== "active") return { error: "memLoginInactive" };

  await db.update(schema.members).set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(schema.members.id, m.id));
  return { member: m };
}
