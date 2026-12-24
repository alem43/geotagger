import type {MiddlewareHandler} from "hono";

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const JSON_TYPE = /^application\/(?:[\w.+-]+\+)?json\s*(?:;|$)/i;
const MULTIPART = /^multipart\/form-data\s*;/i;
const MULTIPART_PATHS = new Set(["/auth/register"]);

export function csrfProtection(allowedOrigins: string[]): MiddlewareHandler {
  const allowed = new Set(allowedOrigins.map((o) => new URL(o).origin));

  return async (c, next) => {
    if (!UNSAFE.has(c.req.method)) return next();

    const origin = c.req.header("Origin");
    const site = c.req.header("Sec-Fetch-Site");
    const trusted =
      origin !== undefined
        ? allowed.has(origin)
        : site === undefined || site === "same-origin" || site === "none";
    if (!trusted) return c.json({error: "Forbidden"}, 403);

    const type = c.req.header("Content-Type");
    const hasBody =
      Number(c.req.header("Content-Length") ?? 0) > 0 ||
      c.req.header("Transfer-Encoding") !== undefined;
    const ok =
      type === undefined
        ? !hasBody
        : JSON_TYPE.test(type) || (MULTIPART.test(type) && MULTIPART_PATHS.has(c.req.path));
    if (!ok) return c.json({error: "Unsupported Media Type"}, 415);

    return next();
  };
}
