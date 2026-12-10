import type {Context} from "hono";
import {getCookie, setCookie, deleteCookie} from "hono/cookie";
import {createHash, randomBytes} from "node:crypto";
import {and, eq, lt} from "drizzle-orm";
import {db} from "../db/db.js";
import {sessions, users, type User} from "../db/schema.js";

export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;
const COOKIE = "session";
const isProd = process.env.NODE_ENV === "production";

// With PROXY_SECRET set, the frontend proxies /api to this server, so the cookie
// is first-party and SameSite=Lax works in every browser. Without it the frontend
// (Vercel) calls the API (Render) cross-site, which needs SameSite=None and is
// blocked by Safari and Brave.
const crossSite = isProd && !process.env.PROXY_SECRET;
const cookieOpts = {
  path: "/",
  httpOnly: true,
  secure: isProd,
  sameSite: crossSite ? ("None" as const) : ("Lax" as const),
};

/** Sessions are stored by SHA-256 of the token, so a DB leak is not a set of working cookies. */
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export async function createSession(c: Context, userId: string) {
  const now = Date.now();
  await db
    .delete(sessions)
    .where(
      and(
        eq(sessions.userId, userId),
        lt(sessions.createdAt, now - SESSION_MAX_AGE_SEC * 1000),
      ),
    );
  const token = randomBytes(32).toString("base64url");
  await db
    .insert(sessions)
    .values({token: hashToken(token), userId, createdAt: now});
  setCookie(c, COOKIE, token, {...cookieOpts, maxAge: SESSION_MAX_AGE_SEC});
}

/** Returns the signed-in user, or null. Expired sessions are deleted. */
export async function currentUser(c: Context): Promise<User | null> {
  const token = getCookie(c, COOKIE);
  if (!token || token.length > 128) return null;
  const hashed = hashToken(token);
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.token, hashed))
    .limit(1);
  if (!session) return null;
  if (Date.now() - session.createdAt > SESSION_MAX_AGE_SEC * 1000) {
    await db.delete(sessions).where(eq(sessions.token, hashed));
    return null;
  }
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);
  return user ?? null;
}

export async function destroySession(c: Context) {
  const token = getCookie(c, COOKIE);
  if (token) await db.delete(sessions).where(eq(sessions.token, hashToken(token)));
  deleteCookie(c, COOKIE, cookieOpts);
}

export const publicUser = (u: User) => ({
  id: u.id,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
  profilePictureUrl: u.profilePictureUrl,
});
