/* CricDNA install support. Private authenticated pages are never stored in an offline cache. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req).catch(() => new Response(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0c1315"><title>CricDNA — Offline</title><style>body{margin:0;background:#0c1315;color:#f1f7f4;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;padding:24px;box-sizing:border-box}main{max-width:400px}h1{font-size:36px;letter-spacing:-1px}span{color:#b8f75e}p{color:#b9ccc6;line-height:1.6}button{font:inherit;font-weight:700;padding:12px 20px;border:0;border-radius:10px;background:#b8f75e;color:#132117}</style><main><h1>cric<span>DNA</span></h1><h2>You are offline.</h2><p>Reconnect to the internet to access your private CricDNA workspace.</p><button onclick="location.reload()">Try again</button></main></html>',
      {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}
    ))
  );
});
