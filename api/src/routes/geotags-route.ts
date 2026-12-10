import {Hono} from "hono";
import {and, desc, eq} from "drizzle-orm";
import crypto from "node:crypto";
import {db} from "../db/db.js";
import {geotags, guesses} from "../db/schema.js";
import type {User} from "../db/schema.js";
import {requireAuth} from "../middleware/requireAuth.js";
import {RateLimiter, tooMany} from "../middleware/rateLimit.js";
import {coord, isLat, isLng} from "../lib/validate.js";

const MINUTE = 60_000;
const previewsByUser = new RateLimiter(120, 10 * MINUTE);
const createsByUser = new RateLimiter(30, 60 * MINUTE);
const PAGE_SIZE = 27;

/** Most recent Mapillary photo within 50 m, or null. Throws on upstream failure. */
async function nearestImage(lat: number, lng: number): Promise<string | null> {
  const params = new URLSearchParams({
    access_token: process.env.MAPILLARY_TOKEN ?? "",
    fields: "id,thumb_1024_url,captured_at",
    lat: String(lat),
    lng: String(lng),
    radius: "50",
  });
  const res = await fetch(`https://graph.mapillary.com/images?${params}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Mapillary ${res.status}`);
  const data = (await res.json()) as {data?: {thumb_1024_url: string; captured_at: number}[]};
  if (!data.data?.length) return null;
  return data.data.reduce((a, b) => (b.captured_at > a.captured_at ? b : a)).thumb_1024_url;
}

const geotagsRoute = new Hono<{Variables: {user: User}}>();
geotagsRoute.use("*", requireAuth);

geotagsRoute.get("/preview", async (c) => {
  const user = c.get("user");
  const wait = previewsByUser.blocked(user.id);
  if (wait) return tooMany(c, wait);
  previewsByUser.hit(user.id);

  const lat = coord(c.req.query("lat"), "lat");
  const lng = coord(c.req.query("lng"), "lng");
  if (lat === null || lng === null) return c.json({error: "Invalid coordinates"}, 400);

  try {
    return c.json({imageUrl: await nearestImage(lat, lng)});
  } catch (err) {
    console.error(err);
    return c.json({error: "Street imagery is unavailable right now."}, 502);
  }
});

// Coordinates are never sent here: they are the answer. They are revealed after a guess.
geotagsRoute.get("/recent", async (c) => {
  const user = c.get("user");
  const offset = Math.min(Math.max(Number(c.req.query("offset")) || 0, 0), 10_000);

  const rows = await db
    .select({
      id: geotags.id,
      imageUrl: geotags.imageUrl,
      createdAt: geotags.createdAt,
      ownerId: geotags.userId,
      guessId: guesses.id,
    })
    .from(geotags)
    .leftJoin(guesses, and(eq(guesses.geotagId, geotags.id), eq(guesses.userId, user.id)))
    .orderBy(desc(geotags.createdAt))
    .limit(PAGE_SIZE + 1)
    .offset(offset);

  return c.json({
    items: rows.slice(0, PAGE_SIZE).map((r) => ({
      id: r.id,
      imageUrl: r.imageUrl,
      createdAt: r.createdAt,
      mine: r.ownerId === user.id,
      guessed: r.guessId !== null,
    })),
    hasMore: rows.length > PAGE_SIZE,
  });
});

geotagsRoute.post("/", async (c) => {
  const user = c.get("user");
  const wait = createsByUser.blocked(user.id);
  if (wait) return tooMany(c, wait);

  const body = await c.req.json().catch(() => null);
  const lat = body?.lat;
  const lng = body?.lng;
  if (!isLat(lat) || !isLng(lng)) return c.json({error: "Invalid location"}, 400);

  let imageUrl: string | null;
  try {
    imageUrl = await nearestImage(lat, lng);
  } catch (err) {
    console.error(err);
    return c.json({error: "Street imagery is unavailable right now."}, 502);
  }
  if (!imageUrl) {
    return c.json({error: "No street view images found within 50 meters of this location."}, 404);
  }

  createsByUser.hit(user.id);
  const row = {id: crypto.randomUUID(), userId: user.id, imageUrl, lat, lng, createdAt: Date.now()};
  await db.insert(geotags).values(row);
  return c.json({id: row.id, imageUrl, lat, lng, createdAt: row.createdAt});
});

export default geotagsRoute;
