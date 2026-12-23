/// <reference types="vitest/config" />
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

/** The local bridge, for `pnpm dev`: start it with `cargo run -p sd-bridge -- --demo`. */
const BRIDGE = 'http://127.0.0.1:2943'

/** Pages allowed to open the bridge's WebSocket through the dev server. */
const DEV_ORIGINS = new Set(['http://127.0.0.1:5173', 'http://localhost:5173'])

// The bridge serves the built app on 127.0.0.1:2943.
// In development, Vite serves it on its own port, loopback only, and forwards `/api` and `/ws`
// to the bridge.
export default defineConfig({
  plugins: [svelte()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: BRIDGE,
        changeOrigin: true,
        // The bridge refuses a write whose `Origin` is not itself: same check and rewrite as /ws.
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq, req, res) => {
            const origin = req.headers.origin
            if (origin === undefined) return
            if (!DEV_ORIGINS.has(origin)) {
              res.writeHead(403).end()
              return
            }
            proxyReq.setHeader('origin', BRIDGE)
          })
        },
      },
      '/ws': {
        target: BRIDGE,
        ws: true,
        changeOrigin: true,
        // The bridge refuses a WebSocket whose `Origin` is not itself. The dev page is on another
        // port: check its origin here (Vite does not), then present the bridge's own origin.
        configure: (proxy) => {
          proxy.on('proxyReqWs', (proxyReq, req, socket) => {
            const origin = req.headers.origin
            if (origin !== undefined && !DEV_ORIGINS.has(origin)) {
              socket.destroy()
              return
            }
            proxyReq.setHeader('origin', BRIDGE)
          })
        },
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['src/test-setup.ts'],
    // Local days and changes of time: the same on every machine and in the CI.
    env: { TZ: 'Europe/Paris' },
  },
})
