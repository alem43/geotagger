import {Hono} from "hono";
import bcrypt from "bcryptjs";
import {and, eq, ne} from "drizzle-orm";
import {getCookie} from "hono/cookie";
import {db} from "../db/db.js";
import {sessions, users} from "../db/schema.js";
import type {User} from "../db/schema.js";
import {hashToken, publicUser} from "../lib/session.js";
import {isText} from "../lib/validate.js";
import {requireAuth} from "../middleware/requireAuth.js";
import {RateLimiter, tooMany} from "../middleware/rateLimit.js";

const passwordChanges = new RateLimiter(10, 15 * 60_000);

const meRoute = new Hono<{Variables: {user: User}}>();
meRoute.use("*", requireAuth);

meRoute.get("/", (c) => c.json(publicUser(c.get("user"))));

meRoute.patch("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);
  const firstName = body?.firstName;
  const lastName = body?.lastName;
  if (!isText(firstName, 1, 50) || !isText(lastName, 1, 50)) {
    return c.json({error: "First and last name must be 1 to 50 characters."}, 400);
  }
  const patch = {firstName: firstName.trim(), lastName: lastName.trim()};
  await db.update(users).set(patch).where(eq(users.id, user.id));
  return c.json(publicUser({...user, ...patch}));
});

meRoute.post("/password", async (c) => {
  const user = c.get("user");
  const wait = passwordChanges.blocked(user.id);
  if (wait) return tooMany(c, wait);

  const body = await c.req.json().catch(() => null);
  const current = body?.currentPassword;
  const next = body?.newPassword;
  if (typeof current !== "string" || typeof next !== "string") {
    return c.json({error: "Enter your current and new password."}, 400);
  }
  if (next.length < 8 || next.length > 200) {
    return c.json({error: "New password must be 8 to 200 characters."}, 400);
  }
  if (!(await bcrypt.compare(current, user.passwordHash))) {
    passwordChanges.hit(user.id);
    return c.json({error: "Current password is wrong."}, 403);
  }

  await db.update(users).set({passwordHash: await bcrypt.hash(next, 10)}).where(eq(users.id, user.id));
  // Sign out every other device; keep this one.
  const token = getCookie(c, "session") ?? "";
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, user.id), ne(sessions.token, hashToken(token))));
  return c.json({ok: true});
});

export default meRoute;
