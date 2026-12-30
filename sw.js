const CACHE_NAME="qss-shell-v32";

const APP_SHELL=[
  "/","/index.html","/user.html","/user_dashboard.html",
  "/admin_panel.html","/super_admin_hub.html","/offline.html",
  "/smart-search.html","/digital-library.html",
  "/assets/css/qss.css","/assets/js/qss-app.js",
  "/assets/js/qss-smart-search.js","/assets/js/qss-digital-library.js",
  "/assets/js/qss-admin-module-loader.js",
  "/favicon.svg","/manifest.webmanifest",
  "/admin/modules/manage-questions.html",
  "/admin/modules/manage-paper-boards.html",
  "/admin/modules/manage-paper-classes.html",
  "/admin/modules/manage-paper-subjects.html",
  "/admin/modules/manage-answer-submissions.html",
  "/admin/modules/manage-member-demands.html",
  "/admin/modules/manage-answer-sales.html",
  "/admin/modules/manage-past-papers.html",
  "/admin/modules/manage-question-volumes.html",
  "/admin/modules/manage-answer-volumes.html",
  "/admin/modules/manage-paper-orders.html",
  "/admin/modules/manage-paper-payments.html",
  "/admin/modules/manage-invoices.html",
  "/admin/modules/manage-books.html",
  "/admin/modules/manage-users.html",
  "/admin/modules/manage-orders.html",
  "/admin/modules/manage-payments.html",
  "/admin/modules/manage-marhala.html",
  "/admin/modules/manage-categories.html",
  "/admin/modules/manage-promo.html",
  "/admin/modules/manage-homepage.html",
  "/admin/modules/manage-settings.html",
  "/admin/modules/manage-practice.html",
  "/admin/modules/manage-notifications.html",
  "/admin/modules/manage-audit.html",
  "/admin/modules/manage-support.html",
  "/admin/modules/manage-library.html",
  "/admin/modules/manage-reports.html",
  "/admin/modules/manage-admins.html"
];
const API_PREFIXES=["/rest/","/auth/","/functions/","/storage/"];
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
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("qss-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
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
    if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(url.pathname,copy));}
    return response;
   }catch(e){
    return await caches.match(url.pathname)||await caches.match("/index.html")||await caches.match("/offline.html")||Response.error();
   }
  })());
  return;
 }
 if(["style","script","image","font"].includes(request.destination)||url.pathname==="/manifest.webmanifest"){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request,{cache:"no-cache"});
    if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}
    return response;
   }catch(e){return await caches.match(request)||Response.error();}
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