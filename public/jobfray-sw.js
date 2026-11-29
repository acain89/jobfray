/* No customer names, addresses, or confirmation capabilities are cached. */
self.addEventListener("push",event=>{event.waitUntil((async()=>{
 let data;try{data=event.data.json();}catch{return;}
 if(!data||!/^[a-f0-9]{64}$/.test(data.deliveryKey))return;
 const cache=await caches.open("jf-push-dedup-v1"),key=new Request(self.location.origin+"/__jf_push__/"+data.deliveryKey);
 if(await cache.match(key))return;await cache.put(key,new Response("1"));const keys=await cache.keys();for(const old of keys.slice(0,Math.max(0,keys.length-100)))await cache.delete(old);
 await self.registration.showNotification("New JobFray request",{body:"Open your dashboard for details.",tag:data.deliveryKey,data:{url:"/dashboard"}});
})());});
self.addEventListener("notificationclick",event=>{event.notification.close();event.waitUntil(clients.openWindow("/dashboard"));});

// Network-only documents. Never cache customer data or queue offline writes.
// Default lifecycle: no skipWaiting, claim, forced reload, or background sync.
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET"||event.request.mode!=="navigate")return;
 event.respondWith(fetch(event.request,{cache:"no-store"}).catch(()=>new Response(
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#36454F"><title>JobFray is offline</title></head><body><main><h1>You are offline</h1><p>Reconnect to view current availability and your dashboard. Requests, bookings and payments cannot be submitted offline.</p><p><a href="/dashboard">Try your dashboard again</a></p></main></body></html>',
  {status:503,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer"}}
 )));
});
