import {Hono} from "hono";
import bcrypt from "bcryptjs";
import {eq, sql} from "drizzle-orm";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {db} from "../db/db.js";
import {passwordResets, sessions, users} from "../db/schema.js";
import {createSession, destroySession, hashToken, publicUser} from "../lib/session.js";
import {passwordResetEmail, sendEmail} from "../lib/email.js";
import {isEmail, isText, sniffImage} from "../lib/validate.js";
import {RateLimiter, clientIp, tooMany} from "../middleware/rateLimit.js";

const MINUTE = 60_000;
const loginFailuresByIp = new RateLimiter(20, 15 * MINUTE);
const loginFailuresByEmail = new RateLimiter(8, 15 * MINUTE);
const registrationsByIp = new RateLimiter(10, 60 * MINUTE);
const resetRequestsByIp = new RateLimiter(10, 60 * MINUTE);
const resetRequestsByEmail = new RateLimiter(3, 60 * MINUTE);
const resetAttemptsByIp = new RateLimiter(20, 15 * MINUTE);
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// Compared against when the email is unknown, so failed logins take the same time either way.
const UNUSED_HASH = bcrypt.hashSync(crypto.randomUUID(), 10);
const MAX_PICTURE = 5 * 1024 * 1024;
export const PROFILES_DIR = path.join(process.cwd(), "uploads", "profiles");

const authRoute = new Hono();

const findByEmail = async (email: string) => {
  const [u] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  return u;
};

authRoute.post("/register", async (c) => {
  const ip = clientIp(c);
  const wait = registrationsByIp.blocked(ip);
  if (wait) return tooMany(c, wait);
  registrationsByIp.hit(ip);

  const body = await c.req.parseBody();
  const {email, password, firstName, lastName, profilePicture} = body;

  if (!isEmail(email)) return c.json({error: "Enter a valid email address."}, 400);
  if (typeof password !== "string" || password.length < 8 || password.length > 200) {
    return c.json({error: "Password must be 8 to 200 characters."}, 400);
  }
  if (!isText(firstName, 1, 50) || !isText(lastName, 1, 50)) {
    return c.json({error: "First and last name must be 1 to 50 characters."}, 400);
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await findByEmail(normalizedEmail)) {
    return c.json({error: "An account with this email already exists."}, 409);
  }

  let pictureName: string | null = null;
  if (profilePicture instanceof File && profilePicture.size > 0) {
    if (profilePicture.size > MAX_PICTURE) {
      return c.json({error: "Profile picture is too large. Max 5 MB."}, 413);
    }
    const bytes = new Uint8Array(await profilePicture.arrayBuffer());
    const ext = sniffImage(bytes);
    if (!ext) return c.json({error: "Profile picture must be a JPEG, PNG or WebP."}, 415);
    pictureName = `${crypto.randomUUID()}.${ext}`;
    await fs.promises.mkdir(PROFILES_DIR, {recursive: true});
    await fs.promises.writeFile(path.join(PROFILES_DIR, pictureName), bytes);
  }

  const user = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    passwordHash: await bcrypt.hash(password, 10),
    profilePictureUrl: pictureName,
    createdAt: Date.now(),
  };
  await db.insert(users).values(user);
  await createSession(c, user.id);

  return c.json(publicUser(user));
});

authRoute.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = body?.email;
  const password = body?.password;
  if (!isEmail(email) || typeof password !== "string" || password.length > 200) {
    return c.json({error: "Invalid credentials"}, 401);
  }

  const ip = clientIp(c);
  const emailKey = email.trim().toLowerCase();
  const wait = loginFailuresByIp.blocked(ip) || loginFailuresByEmail.blocked(emailKey);
  if (wait) return tooMany(c, wait);

  const user = await findByEmail(emailKey);
  const valid = await bcrypt.compare(password, user?.passwordHash ?? UNUSED_HASH);
  if (!user || !valid) {
    loginFailuresByIp.hit(ip);
    loginFailuresByEmail.hit(emailKey);
    return c.json({error: "Invalid credentials"}, 401);
  }

  loginFailuresByEmail.reset(emailKey);
  await createSession(c, user.id);
  return c.json(publicUser(user));
});

// Same answer whether or not the account exists, and the email goes out in the
// background, so neither the reply nor its timing reveals who has an account.
authRoute.post("/forgot-password", async (c) => {
  const ip = clientIp(c);
  const wait = resetRequestsByIp.blocked(ip);
  if (wait) return tooMany(c, wait);
  resetRequestsByIp.hit(ip);

  const body = await c.req.json().catch(() => null);
  if (!isEmail(body?.email)) return c.json({error: "Enter a valid email address."}, 400);
  const email = body.email.trim().toLowerCase();
  const reply = {message: "If an account uses that email, a reset link is on its way."};

  if (resetRequestsByEmail.blocked(email)) return c.json(reply);
  resetRequestsByEmail.hit(email);

  const user = await findByEmail(email);
  if (!user) return c.json(reply);

  const token = crypto.randomBytes(32).toString("base64url");
  await db.delete(passwordResets).where(eq(passwordResets.userId, user.id));
  await db.insert(passwordResets).values({tokenHash: hashToken(token), userId: user.id, createdAt: Date.now()});

  // A fragment, not a query string: it never reaches server or CDN logs.
  const link = `${FRONTEND_URL}/auth/resetPassword#token=${token}`;
  sendEmail({to: user.email, ...passwordResetEmail(link, user.firstName)}).catch((err) =>
    console.error("Password reset email failed:", err),
  );
  return c.json(reply);
});

authRoute.post("/reset-password", async (c) => {
  const ip = clientIp(c);
  const wait = resetAttemptsByIp.blocked(ip);
  if (wait) return tooMany(c, wait);
  resetAttemptsByIp.hit(ip);

  const body = await c.req.json().catch(() => null);
  const token = body?.token;
  const password = body?.password;
  if (typeof token !== "string" || token.length < 20 || token.length > 200) {
    return c.json({error: "This reset link is invalid or has expired. Ask for a new one."}, 400);
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 200) {
    return c.json({error: "Password must be 8 to 200 characters."}, 400);
  }

  const [reset] = await db
    .select()
    .from(passwordResets)
    .where(eq(passwordResets.tokenHash, hashToken(token)))
    .limit(1);
  if (!reset || Date.now() - reset.createdAt > 30 * MINUTE) {
    if (reset) await db.delete(passwordResets).where(eq(passwordResets.tokenHash, reset.tokenHash));
    return c.json({error: "This reset link is invalid or has expired. Ask for a new one."}, 400);
  }
  const [user] = await db.select().from(users).where(eq(users.id, reset.userId)).limit(1);
  if (!user) return c.json({error: "This reset link is invalid."}, 400);

  await db.batch([
    db.update(users).set({passwordHash: await bcrypt.hash(password, 10)}).where(eq(users.id, user.id)),
    db.delete(passwordResets).where(eq(passwordResets.userId, user.id)),
    db.delete(sessions).where(eq(sessions.userId, user.id)),
  ]);
  loginFailuresByEmail.reset(user.email);
  await createSession(c, user.id);
  return c.json(publicUser(user));
});

authRoute.post("/logout", async (c) => {
  await destroySession(c);
  return c.json({ok: true});
});

export default authRoute;
