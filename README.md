<h1 align="center">Geotagger</h1>

<p align="center">
  A geography guessing game built on real street-level photos.<br />
  Pin a place, and other players have to find it on the map.
</p>

<p align="center">
  <a href="https://geotagger-omega.vercel.app"><b>Live app</b></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#engineering-decisions">Engineering decisions</a> ·
  <a href="#running-locally">Run locally</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-1F2937?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React_19-1F2937?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TanStack_Start-1F2937?style=flat-square" alt="TanStack Start" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-1F2937?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Leaflet-1F2937?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet" />
  <img src="https://img.shields.io/badge/Hono-1F2937?style=flat-square&logo=hono&logoColor=white" alt="Hono" />
  <img src="https://img.shields.io/badge/Drizzle_ORM-1F2937?style=flat-square&logo=drizzle&logoColor=white" alt="Drizzle ORM" />
  <img src="https://img.shields.io/badge/Turso-1F2937?style=flat-square&logo=turso&logoColor=white" alt="Turso" />
  <img src="https://img.shields.io/badge/Vercel-1F2937?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
  <img src="https://img.shields.io/badge/Render-1F2937?style=flat-square&logo=render&logoColor=white" alt="Render" />
</p>

---

## How it works

1. **Pin a place.** A signed-in player drags the map marker to any spot.
2. **Get a real photo.** The API asks Mapillary for street-level images within 50 m of the pin and keeps the most recent one. If there is no coverage nearby, the player is told to try another spot.
3. **Guess.** Other players open the photo, study it, and drag the marker to where they think it was taken.
4. **Score.** The server measures the distance between the guess and the real location and returns it in meters. Each player's three closest guesses are shown on their home page.

<!--
SCREENSHOTS: add files to docs/images/ and uncomment.

<p>
  <img src="docs/images/home.png" alt="Home with recent locations" width="66%" />
  <img src="docs/images/mobile.png" alt="Home on mobile" width="32%" />
</p>
<p>
  <img src="docs/images/guess.png" alt="Guessing a location" width="49%" />
  <img src="docs/images/profile.png" alt="Profile" width="49%" />
</p>
-->

## Features

| | |
|---|---|
| **Street-level challenges** | Locations come from Mapillary imagery, so every challenge is a real photo of a real place. |
| **Map guessing** | Interactive Leaflet map on OpenStreetMap tiles. Drag the marker to place a guess. |
| **Distance scoring** | Great-circle distance in meters, calculated on the server. |
| **Best guesses** | Each player's top three guesses, ranked by distance. |
| **Place names** | After a guess, reverse geocoding shows where the photo actually was. |
| **Accounts** | Email/password sign-up with an optional profile picture, session-based auth, profile editing and password reset by email (Resend). |
| **Responsive** | Layouts for mobile, tablet and desktop. |

## Architecture

```mermaid
flowchart LR
    U[Browser] --> F["Frontend<br/>React · TanStack Start<br/>Vercel"]
    F -->|REST / JSON, session cookie| A["API<br/>Hono · TypeScript<br/>Render"]
    A --> D[("Turso / libSQL<br/>Drizzle ORM")]
    A --> M["Mapillary<br/>street-level imagery"]
    F --> O["OpenStreetMap tiles<br/>Nominatim · Geoapify"]
```

```
geotagger/
├── web/   # TanStack Start app: routes, components, Leaflet map. Deployed to Vercel
└── api/   # Hono API: auth, geotags, guesses, Drizzle schema and migrations. Deployed to Render
```

**Data model:** `users`, `sessions`, `geotags` (image URL and coordinates) and `guesses` (guessed coordinates and distance), managed with Drizzle migrations.

## Engineering decisions

**Real photos instead of uploads.**
Problem: player uploads would need moderation and storage, and most phone photos don't have reliable GPS data.
Solution: the player picks coordinates and the API fetches the newest Mapillary image within 50 m. Every challenge comes with verified coordinates, and nothing has to be stored except a URL.

**Scoring on the server, answers never on the client.**
The client only sends the guessed coordinates. The API loads the real location, calculates the haversine distance and stores the result, so a player can't send a fake score. The list of uploads carries no coordinates; the real location is returned only after a guess. Each player gets one guess per location and can't guess their own uploads, so best scores can't be farmed.

**Sessions that work across domains.**
The frontend (Vercel) and the API (Render) run on different domains. Sessions live in the database, and the token goes in an `HttpOnly` cookie. Called cross-site, the production cookie is `Secure; SameSite=None`; behind the `/api` proxy (below) it's a first-party `SameSite=Lax` cookie, which Safari and Brave accept. Locally it's `SameSite=Lax`. Session tokens are stored as SHA-256 hashes and expire after 30 days. Because the cookie is sent cross-site, every state-changing request must carry the frontend's `Origin` and a JSON body (multipart only for sign-up), which blocks CSRF.

**Abuse limits.**
Failed logins are rate-limited per IP and per account, sign-ups per IP, and Mapillary lookups, uploads and guesses per user, so the shared Mapillary token can't be drained.

**Safe file handling.**
Profile pictures are identified by their file signature, not the browser-sent type (JPEG, PNG, WebP only), with a 5 MB limit, and saved under random UUID names. The route that serves them only accepts names in that exact format, so encoded `../` paths can't reach other files on the server.

**Leaflet without SSR crashes.**
Leaflet touches `window` as soon as it loads, which breaks server rendering. The map is imported dynamically on the client, so the page still renders on the server and the map loads right after.

**Keeping dependencies patched.**
TanStack Start was upgraded to a release that fixes a known XSS vulnerability (CVE-2026-102989). The target version was chosen to stay compatible with the project's Vite 7 setup instead of forcing a major build-tool upgrade.

## Deploying: one domain for the browser

Safari and Brave block cookies sent to another site, so in production the frontend proxies `/api/*` to the API and the browser only ever talks to the Vercel domain.

- **Vercel (web):** `VITE_API_URL=/api`, `API_PROXY_TARGET=https://<your-api>.onrender.com`, `API_PROXY_SECRET=<random string>`
- **Render (api):** `PROXY_SECRET=<the same string>`, `NODE_ENV=production`, `FRONTEND_URL=https://geotagger-omega.vercel.app`

With `PROXY_SECRET` set, the API issues a first-party `SameSite=Lax` cookie and reads the client IP for rate limits from Vercel's `X-Real-IP`, but only on requests carrying the secret.

## Running locally

Requires Node.js 20+, pnpm and a Turso database.

```bash
git clone https://github.com/alem43/geotagger
cd geotagger

# API, http://localhost:8787
cd api
pnpm install
pnpm db:migrate
pnpm dev

# Frontend, http://localhost:3000 (second terminal)
cd web
pnpm install
pnpm dev
```

`api/.env`

```
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=
MAPILLARY_TOKEN=
FRONTEND_URL=http://localhost:3000
NODE_ENV=development
```

See `api/.env.example`.

`web/.env`

```
VITE_API_URL=http://localhost:8787
VITE_GEOAPIFY_KEY=
```

## Credits

Built during the Paroot Academy program. The visual design was provided by [paroot.io](https://paroot.io); the frontend implementation, API and database are my own work. Street-level imagery © Mapillary contributors, map data © OpenStreetMap contributors.

## Author

**Alem Begunić**, web developer, studying at the Faculty of Information Technology, Džemal Bijedić University of Mostar.

[LinkedIn](https://www.linkedin.com/in/alem-begunić-92024a403) · [Upwork](https://www.upwork.com/freelancers/~01abb632abe0959be4)

## License

MIT
