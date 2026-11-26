import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Production builds ship a Content-Security-Policy meta tag and a no-referrer
// policy. Dev keeps them off because the dev server needs inline HMR scripts
// and a websocket. CSP in a meta tag cannot set frame-ancestors; that header
// has to come from the host that serves the build.
const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://collabspace.huma-volve.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://collabspace.huma-volve.com",
].join('; ')

const securityMeta = {
  name: 'security-meta',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
    { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
  ],
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), securityMeta],
  build: { sourcemap: false }, // never ship source maps
})
