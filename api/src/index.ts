import "dotenv/config";
import {serve} from "@hono/node-server";
import {Hono} from "hono";
import {cors} from "hono/cors";
import {bodyLimit} from "hono/body-limit";
import {logger} from "hono/logger";
import {secureHeaders} from "hono/secure-headers";
import fs from "node:fs";
import path from "node:path";
import healthRoute from "./routes/health-route.js";
import authRoute, {PROFILES_DIR} from "./routes/auth-route.js";
import meRoute from "./routes/me-route.js";
import geotagsRoute from "./routes/geotags-route.js";
import guessesRoute from "./routes/guesses-route.js";
import {csrfProtection} from "./middleware/csrf.js";
import {ensureSchema} from "./db/ensure.js";
import {cleanProfilePictures} from "./lib/clean-profile-pictures.js";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

const app = new Hono();

app.use("*", logger());
app.use("*", secureHeaders({crossOriginResourcePolicy: "cross-origin"}));
app.use("*", cors({origin: FRONTEND_URL, credentials: true}));
app.use("*", csrfProtection([FRONTEND_URL]));
app.use(
  "*",
  bodyLimit({maxSize: 6 * 1024 * 1024, onError: (c) => c.json({error: "Request too large"}, 413)}),
);

app.get("/", (c) => c.text("Geotagger API"));
app.route("/health", healthRoute);
app.route("/auth", authRoute);
app.route("/me", meRoute);
app.route("/geotags", geotagsRoute);
app.route("/guesses", guessesRoute);

const PROFILE_MIME: Record<string, string> = {jpg: "image/jpeg", png: "image/png", webp: "image/webp"};
const PROFILE_FILENAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

app.get("/uploads/profiles/:filename", async (c) => {
  const filename = c.req.param("filename");
  const match = PROFILE_FILENAME.exec(filename);
  if (!match) return c.text("File not found", 404);
  try {
    const file = await fs.promises.readFile(path.join(PROFILES_DIR, filename));
    return c.body(file, 200, {
      "Content-Type": PROFILE_MIME[match[1]],
      "Cache-Control": "public, max-age=31536000, immutable",
    });
  } catch {
    return c.text("File not found", 404);
  }
});

app.notFound((c) => c.json({error: "Not found"}, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({error: "Internal server error"}, 500);
});

ensureSchema().catch((err) => console.error("Schema check failed:", err));
cleanProfilePictures(PROFILES_DIR)
  .then(({checked, cleaned}) => console.log(`Profile pictures: ${checked} checked, ${cleaned} cleaned of metadata`))
  .catch((err) => console.error("Profile picture cleanup failed:", err));

serve(
  {fetch: app.fetch, port: Number(process.env.PORT) || 8787, hostname: "0.0.0.0"},
  (info) => console.log(`Server is running on port ${info.port}`),
);
