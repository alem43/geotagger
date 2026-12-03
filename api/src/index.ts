import "dotenv/config";
import {serve} from "@hono/node-server";
import {Hono} from "hono";
import {cors} from "hono/cors";
import bcrypt from "bcryptjs";
import {db} from "./db/db.js";
import {users, sessions} from "./db/schema.js";
import {eq} from "drizzle-orm";
import {requireAuth} from "./middleware/requireAuth.js";
import healthRoute from "./routes/health-route.js";
import authRoute from "./routes/auth-route.js";
import meRoute from "./routes/me-route.js";
import geotagsRoute from "./routes/geotags-route.js";
import guessesRoute from "./routes/guesses-route.js";
import {logger} from "hono/logger";
import fs from "fs";
import path from "path";

const app = new Hono();

app.use("*", logger());

app.use(
  "*",
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  }),
);

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.route("/health", healthRoute);

app.route("/auth", authRoute);

app.route("/me", meRoute);

app.use("/protected", requireAuth);

app.get("/protected", (c) => {
  const user = c.get("user");
  return c.text(`ok protected: ${user.email}`);
});

const PROFILES_DIR = path.join(process.cwd(), "uploads", "profiles");
const PROFILE_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
// Matches only names produced by /auth/register (UUID + known extension),
// so decoded params like "..%2F..%2F.env" can never escape PROFILES_DIR.
const PROFILE_FILENAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

app.get("/uploads/profiles/:filename", async (c) => {
  const filename = c.req.param("filename");
  const match = PROFILE_FILENAME.exec(filename);

  if (!match) {
    return c.text("File not found", 404);
  }

  try {
    const file = await fs.promises.readFile(path.join(PROFILES_DIR, filename));
    return c.body(file, 200, {
      "Content-Type": PROFILE_MIME_TYPES[match[1]],
      "X-Content-Type-Options": "nosniff",
    });
  } catch {
    return c.text("File not found", 404);
  }
});

app.route("/geotags", geotagsRoute);

app.route("/guesses", guessesRoute);

serve(
  {
    fetch: app.fetch,
    port: Number(process.env.PORT) || 8787,
    hostname: "0.0.0.0",
  },
  (info) => {
    console.log(`Server is running on port ${info.port}`);
  },
);
