# Geotagger

A full-stack geography guessing game. Players pin a place on the map, Geotagger turns it into a street-level photo, and other players guess where the photo was taken. Each guess is scored by its distance from the real location.

**Live:** https://geotagger-omega.vercel.app

Built during the Paroot Academy program from a provided design. The design belongs to paroot.io; the code is mine.

## How it works

1. A signed-in player drops a pin on a Leaflet map.
2. The API asks Mapillary for the most recent street-level image within 50 m of that point and saves it as a geotag. If there is no image nearby, the player is told to pick another spot.
3. Other players open a geotag, place their guess on the map, and the API scores it with the haversine formula (great-circle distance in meters).
4. Each player's three best guesses are shown on their home page.

## Features

- Email/password auth: bcrypt hashing, server-side sessions in an httpOnly cookie
- Profile picture upload with type and size validation (JPEG/PNG/WebP, max 5 MB)
- Geotag creation backed by Mapillary street-level imagery
- Distance-based scoring and personal top-3 guesses
- Reverse geocoding (Geoapify) to show the place name of a geotag
- Responsive layout, mobile through desktop

## Stack

| Layer    | Tech                                                         |
| -------- | ------------------------------------------------------------ |
| Frontend | React 19, TypeScript, TanStack Start/Router, Tailwind CSS 4, React Hook Form + Zod, Leaflet |
| Backend  | Node.js, Hono, TypeScript                                    |
| Database | Turso (libSQL) with Drizzle ORM and migrations               |
| Hosting  | Vercel (frontend), Render (API)                              |

## Project structure

```
api/   Hono API: routes (auth, me, geotags, guesses, health), auth middleware, Drizzle schema and migrations
web/   TanStack Start app: routes (home, auth, profile), components, styles
```

## Running locally

Requires Node.js 20+ and pnpm.

```bash
git clone https://github.com/alem43/geotagger
cd geotagger

# API: http://localhost:8787
cd api
pnpm install
pnpm db:migrate
pnpm dev

# Web: http://localhost:3000 (second terminal)
cd web
pnpm install
pnpm dev
```

### Environment variables

`api/.env`

```
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=
MAPILLARY_TOKEN=
FRONTEND_URL=http://localhost:3000
```

`web/.env`

```
VITE_API_URL=http://localhost:8787
VITE_GEOAPIFY_KEY=
```

## License

MIT
