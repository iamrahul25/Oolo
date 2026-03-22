import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { writeFileSync } from 'fs'
import { join, dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const reactRouterProd = join(__dirname, 'node_modules/react-router/dist/production')

// Service worker: cache landing page images for faster repeat loads.
// Includes Push API handlers so notifications show even when the PWA/tab is closed.
/** Non-blocking CSS: preload + apply on load (addresses PSI “render-blocking requests” for /assets/*.css). */
function deferRenderBlockingStylesheets() {
  return {
    name: 'defer-render-blocking-stylesheets',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html.replace(
          /<link\s+rel="stylesheet"\s+([^>]*?)\s*href="([^"]+\.css)"([^>]*)\s*\/?>/gi,
          (_, before, href, after) => {
            const cross = /\bcrossorigin\b/i.test(`${before}${after}`) ? ' crossorigin' : ''
            return (
              `<link rel="preload"${cross} href="${href}" as="style" onload="this.onload=null;this.rel='stylesheet'">` +
              `<noscript><link rel="stylesheet"${cross} href="${href}"></noscript>`
            )
          },
        )
      },
    },
  }
}

const SW_CODE = `self.addEventListener("install",(event)=>{self.skipWaiting()});
self.addEventListener("activate",(event)=>{event.waitUntil(self.clients.claim())});

self.addEventListener("fetch",(e)=>{
  if(e.request.method!=="GET") return;
  const url=new URL(e.request.url);
  const pathname=url.pathname||"";
  if(pathname.endsWith(".mp4")||pathname.endsWith(".webm")||pathname.endsWith(".m4v")) return;
  const isImage=
    pathname.startsWith("/images/") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".gif") ||
    pathname.endsWith(".jpg") ||
    pathname.endsWith(".jpeg") ||
    pathname.endsWith(".webp");

  if(!isImage) return; // default browser fetch for everything else

  const cacheName="images-cache-v1";
  e.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(e.request);

    if(cached){
      // Stale-while-revalidate: respond immediately, update in background.
      e.waitUntil(
        fetch(e.request).then((res)=>{
          if(res && res.ok && res.status===200) cache.put(e.request, res.clone());
        }).catch(()=>{})
      );
      return cached;
    }

    const res=await fetch(e.request);
    if(res && res.ok && res.status===200) cache.put(e.request, res.clone());
    return res;
  })());
});

self.addEventListener("push",(event)=>{
  event.waitUntil((async()=>{
    let payload={};
    try{
      if(event.data){
        try{payload=await event.data.json();}catch{
          const text=await event.data.text();
          payload=text?JSON.parse(text):{};
        }
      }
    }catch{payload={};}

    const title=payload.title||"Oolo";
    const options={
      body:payload.body||"",
      tag:payload.tag||"oolo-lobby",
      data:{url:payload.url||"/"},
    };
    return self.registration.showNotification(title,options);
  })());
});

self.addEventListener("notificationclick",(event)=>{
  event.waitUntil((async()=>{
    event.notification.close();
    const url=event.notification&&event.notification.data&&event.notification.data.url?event.notification.data.url:"/";
    const allClients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of allClients){
      const clientUrl=client.url||"";
      if(clientUrl===url||clientUrl.endsWith(url)){
        await client.focus();
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});`

export default defineConfig({
  // react-router's package exports default to dist/development; alias to production for smaller client bundles.
  resolve: {
    // Longer match first — otherwise `react-router` captures `react-router/dom` as a path suffix.
    alias: [
      { find: 'react-router/dom', replacement: resolve(reactRouterProd, 'dom-export.mjs') },
      { find: 'react-router', replacement: resolve(reactRouterProd, 'index.mjs') },
    ],
  },
  plugins: [
    deferRenderBlockingStylesheets(),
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
        name: 'Oolo - Video Chat',
        short_name: 'Oolo',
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
