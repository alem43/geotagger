import { defineConfig, loadEnv } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import viteTsConfigPaths from 'vite-tsconfig-paths'
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

function securityHeaders(apiUrl: string) {
  // "/api" (proxied, same origin) is already covered by 'self'.
  const api = apiUrl.startsWith('/') ? '' : new URL(apiUrl).origin
  // 'unsafe-inline' scripts are needed until SSR hydration scripts carry a nonce,
  // so the policy is reported, not enforced. Switch the key to
  // Content-Security-Policy once the browser console shows no reports.
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${api} https://*.fbcdn.net https://*.mapillary.com https://tile.openstreetmap.de`,
    "font-src 'self'",
    `connect-src 'self' ${api} https://nominatim.openstreetmap.org https://api.geoapify.com`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ')

  return {
    'Content-Security-Policy-Report-Only': csp,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), payment=()',
  }
}

export default defineConfig(({ mode }) => {
  // '' loads every variable, not only VITE_*: the proxy settings below are
  // server-only and must never reach the browser bundle.
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.API_PROXY_TARGET?.replace(/\/+$/, '')
  return {
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      port: 3000,
    },
    plugins: [
      nitro({
        rollupConfig: { external: [/^@sentry\//] },
        // The function also proxies /api to Render; 60 s covers a cold start.
        vercel: { functions: { maxDuration: 60 } },
        routeRules: {
          '/**': {
            headers: securityHeaders(
              env.VITE_API_URL || 'http://localhost:8787',
            ),
          },
          // With API_PROXY_TARGET set (and VITE_API_URL=/api), the browser only
          // talks to this site, so the session cookie is first-party, which
          // Safari and Brave require. The secret header lets the API trust the
          // client IP Vercel puts in X-Real-IP; passing headers also makes Nitro
          // proxy inside the function rather than via a plain Vercel rewrite.
          ...(proxyTarget
            ? {
                '/api/**': {
                  proxy: {
                    to: `${proxyTarget}/**`,
                    headers: { 'x-proxy-secret': env.API_PROXY_SECRET ?? '' },
                  },
                },
              }
            : {}),
        },
      }),
      viteTsConfigPaths({
        projects: ['./tsconfig.json'],
      }),
      tailwindcss(),
      tanstackStart(),
      viteReact(),
    ],
  }
})
