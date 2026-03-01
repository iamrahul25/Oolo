import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { writeFileSync } from 'fs'
import { join } from 'path'

// Online-only service worker (no cache) - inlined to avoid separate file
const SW_CODE = `self.addEventListener("fetch",e=>{e.respondWith(fetch(e.request))});`

export default defineConfig({
  plugins: [
    {
      name: 'write-sw',
      buildStart() {
        writeFileSync(join(process.cwd(), 'public', 'sw.js'), SW_CODE)
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      strategies: 'injectManifest',
      srcDir: 'public',
      filename: 'sw.js',
      injectManifest: { injectionPoint: undefined },
      manifest: {
        name: 'AnyConnect - Video Chat',
        short_name: 'AnyConnect',
        description: 'Connect with people around the world via video chat',
        theme_color: '#667eea',
        background_color: '#667eea',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: '/icon-192.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      devOptions: { enabled: true },
    }),
  ],
})
