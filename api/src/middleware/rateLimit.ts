import type {Context} from "hono";
import {getConnInfo} from "@hono/node-server/conninfo";
import {timingSafeEqual} from "node:crypto";

type Window = {count: number; resetAt: number};

/** Fixed-window counters in memory. The API runs as one instance; a restart resets them. */
export class RateLimiter {
  private windows = new Map<string, Window>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {
    setInterval(() => this.prune(), windowMs).unref();
  }

  /** Seconds to wait if `key` is over its limit, otherwise 0. */
  blocked(key: string): number {
    const w = this.windows.get(key);
    if (w && w.resetAt > Date.now() && w.count >= this.limit) {
      return Math.ceil((w.resetAt - Date.now()) / 1000);
    }
    return 0;
  }

  hit(key: string) {
    const now = Date.now();
    const w = this.windows.get(key);
    if (!w || w.resetAt <= now) this.windows.set(key, {count: 1, resetAt: now + this.windowMs});
    else w.count++;
  }

  reset(key: string) {
    this.windows.delete(key);
  }

  private prune() {
    const now = Date.now();
    for (const [k, w] of this.windows) if (w.resetAt <= now) this.windows.delete(k);
  }
}

export function tooMany(c: Context, retryAfter: number) {
  c.header("Retry-After", String(retryAfter));
  return c.json({error: "Too many attempts. Try again later."}, 429);
}

/** True when the request came through the frontend's /api proxy. */
function fromTrustedProxy(c: Context) {
  const secret = process.env.PROXY_SECRET;
  const sent = c.req.header("X-Proxy-Secret");
  if (!secret || !sent) return false;
  const a = Buffer.from(sent);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Through the frontend's /api proxy, requests reach Render from Vercel, so the
 * client IP comes from X-Real-IP (set by Vercel, not by the client), trusted only
 * when the proxy's shared secret matches. Direct requests come through
 * Cloudflare, which sets CF-Connecting-IP and overwrites any client value.
 * X-Forwarded-For is not used: its first entry is client-controlled.
 */
export function clientIp(c: Context) {
  if (fromTrustedProxy(c)) {
    const real = c.req.header("X-Real-IP");
    if (real) return real.trim();
  }
  return c.req.header("CF-Connecting-IP") ?? getConnInfo(c).remote.address ?? "unknown";
}
