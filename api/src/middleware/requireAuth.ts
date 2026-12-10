import type {MiddlewareHandler} from "hono";
import type {User} from "../db/schema.js";
import {currentUser} from "../lib/session.js";

export const requireAuth: MiddlewareHandler<{Variables: {user: User}}> = async (c, next) => {
  const user = await currentUser(c);
  if (!user) return c.json({error: "Unauthorized"}, 401);
  c.set("user", user);
  await next();
};
