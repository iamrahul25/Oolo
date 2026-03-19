import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { writeFileSync } from 'fs'
import { join } from 'path'

// Online-only service worker (no cache) - inlined to avoid separate file.
// Includes Push API handlers so notifications show even when the PWA/tab is closed.
const SW_CODE = `self.addEventListener("install",(event)=>{self.skipWaiting()});
self.addEventListener("activate",(event)=>{event.waitUntil(self.clients.claim())});

self.addEventListener("fetch",(e)=>{e.respondWith(fetch(e.request))});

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
