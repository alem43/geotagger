import {Hono} from "hono";
import {and, asc, eq} from "drizzle-orm";
import crypto from "node:crypto";
import {db} from "../db/db.js";
import {geotags, guesses} from "../db/schema.js";
import type {User} from "../db/schema.js";
import {requireAuth} from "../middleware/requireAuth.js";
import {RateLimiter, tooMany} from "../middleware/rateLimit.js";
import {isLat, isLng} from "../lib/validate.js";

const guessesByUser = new RateLimiter(120, 10 * 60_000);

/** Great-circle distance (haversine), meters. */
function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const guessesRoute = new Hono<{Variables: {user: User}}>();
guessesRoute.use("*", requireAuth);

guessesRoute.post("/", async (c) => {
  const user = c.get("user");
  const wait = guessesByUser.blocked(user.id);
  if (wait) return tooMany(c, wait);
  guessesByUser.hit(user.id);

  const body = await c.req.json().catch(() => null);
  const geotagId = body?.geotagId;
  const lat = body?.lat;
  const lng = body?.lng;
  if (typeof geotagId !== "string" || geotagId.length > 64 || !isLat(lat) || !isLng(lng)) {
    return c.json({error: "Invalid guess"}, 400);
  }

  const [geotag] = await db.select().from(geotags).where(eq(geotags.id, geotagId)).limit(1);
  if (!geotag) return c.json({error: "Location not found"}, 404);
  if (geotag.userId === user.id) {
    return c.json({error: "You can't guess a location you uploaded."}, 403);
  }

  // One guess per location, so best scores can't be farmed by retrying.
  const [previous] = await db
    .select({id: guesses.id})
    .from(guesses)
    .where(and(eq(guesses.userId, user.id), eq(guesses.geotagId, geotagId)))
    .limit(1);
  if (previous) return c.json({error: "You already guessed this location."}, 409);

  const distance = distanceMeters(lat, lng, geotag.lat, geotag.lng);
  await db.insert(guesses).values({
    id: crypto.randomUUID(),
    userId: user.id,
    geotagId,
    guessedLat: lat,
    guessedLng: lng,
    distanceMeters: distance,
    createdAt: Date.now(),
  });

  return c.json({distanceMeters: distance, lat: geotag.lat, lng: geotag.lng});
});

guessesRoute.get("/top3", async (c) => {
  const user = c.get("user");
  const top = await db
    .select({
      id: guesses.id,
      distanceMeters: guesses.distanceMeters,
      imageUrl: geotags.imageUrl,
    })
    .from(guesses)
    .innerJoin(geotags, eq(guesses.geotagId, geotags.id))
    .where(eq(guesses.userId, user.id))
    .orderBy(asc(guesses.distanceMeters))
    .limit(3);
  return c.json(top);
});

export default guessesRoute;
