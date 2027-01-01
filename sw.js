const CACHE_NAME="qss-shell-v44";

const APP_SHELL=[
  "/","/index.html","/user.html","/user_dashboard.html",
  "/admin_panel.html","/super_admin_hub.html","/offline.html",
  "/digital-library.html","/smart-search.html",
  "/assets/css/qss.css","/assets/js/qss-app.js","/assets/js/qss-member.js",
  "/assets/js/qss-admin-module-loader.js",
  "/assets/js/qss-smart-search.js","/assets/js/qss-digital-library.js",
  "/favicon.svg","/manifest.webmanifest",
  "/manage-questions.html",
  "/manage-paper-boards.html",
  "/manage-paper-classes.html",
  "/manage-paper-subjects.html",
  "/manage-answer-submissions.html",
  "/manage-member-demands.html",
  "/manage-answer-sales.html",
  "/manage-past-papers.html",
  "/manage-question-volumes.html",
  "/manage-answer-volumes.html",
  "/manage-paper-orders.html",
  "/manage-paper-payments.html",
  "/manage-invoices.html",
  "/manage-books.html",
  "/manage-users.html",
  "/manage-orders.html",
  "/manage-payments.html",
  "/manage-marhala.html",
  "/manage-categories.html",
  "/manage-promo.html",
  "/manage-homepage.html",
  "/manage-settings.html",
  "/manage-practice.html",
  "/manage-notifications.html",
  "/manage-audit.html",
  "/manage-support.html",
  "/manage-library.html",
  "/manage-reports.html",
  "/manage-admins.html"
];
const API_PREFIXES=["/rest/","/auth/","/functions/","/storage/"];

async function cachedAsset(request,url){
  const cache=await caches.open(CACHE_NAME);
  return await cache.match(url.pathname)||await cache.match(request);
}

self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await Promise.all(APP_SHELL.map(async path=>{
   try{
    const response=await fetch(path,{cache:"reload"});
    if(response.ok){await cache.put(path,response);}
    else{console.warn("SW preload failed:",path,response.status);}
   }catch(e){console.warn("SW preload error:",path,e.message);}
  }));
  await self.skipWaiting();
 })());
});

self.addEventListener("activate",event=>{
 event.waitUntil(
  caches.keys()
   .then(keys=>Promise.all(keys.filter(key=>key.startsWith("qss-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key))))
   .then(()=>self.clients.claim())
 );
});

self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin||API_PREFIXES.some(prefix=>url.pathname.startsWith(prefix)))return;

 if(request.mode==="navigate"){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:"no-store"});
    if(response.ok){
     const copy=response.clone();
     caches.open(CACHE_NAME).then(cache=>cache.put(url.pathname,copy));
    }else{
     const cached=await cachedAsset(request,url);
     if(cached)return cached;
    }
    return response;
   }catch(e){
    return await cachedAsset(request,url)||await caches.match("/index.html")||await caches.match("/offline.html")||new Response("অফলাইন — সংযোগ ফিরে এলে আবার চেষ্টা করুন।",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
   }
  })());
  return;
 }

 if(["style","script","image","font"].includes(request.destination)||url.pathname==="/manifest.webmanifest"){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:"no-cache"});
    if(response.ok){
     const copy=response.clone();
     caches.open(CACHE_NAME).then(cache=>cache.put(url.pathname,copy));
     return response;
    }
    return await cachedAsset(request,url)||response;
   }catch(e){
    const cached=await cachedAsset(request,url);
    if(cached)return cached;
    return new Response("",{status:503,statusText:"Asset unavailable"});
   }
  })());
 }
});

self.addEventListener("push",event=>{
 let payload={title:"QSS — নতুন নোটিফিকেশন",body:"আপনার জন্য নতুন নোটিফিকেশন এসেছে"};
 try{if(event.data)payload={...payload,...event.data.json()};}catch(e){if(event.data)payload.body=event.data.text();}
 event.waitUntil(self.registration.showNotification(payload.title,{body:payload.body,icon:"/favicon.svg",badge:"/favicon.svg",data:{url:payload.url||"/"},tag:payload.tag||"qss-notification"}));
});

self.addEventListener("notificationclick",event=>{
 event.notification.close();
 const target=new URL(event.notification.data?.url||"/",self.location.origin).href;
 event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{
  for(const client of list){if("focus"in client){client.navigate(target);return client.focus();}}
  return clients.openWindow(target);
 }));
});
