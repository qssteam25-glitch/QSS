/* QSS Admin Module Loader — each admin feature has its own HTML module and a centrally governed permission manifest. */
(()=>{
 const host=document.getElementById("admin-module-container");
 const showError=message=>{if(host)host.innerHTML='<div class="empty">অ্যাডমিন ফিচার লোড হয়নি: '+String(message).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</div>';};
 async function boot(){
  if(!host){showError("মডিউল কন্টেইনার পাওয়া যায়নি");return;}
  try{
   const manifestResponse=await fetch("/admin/modules/registry.json",{cache:"no-store"});
   if(!manifestResponse.ok)throw new Error("ফিচার রেজিস্ট্রি লোড হয়নি (HTTP "+manifestResponse.status+")");
   const registry=await manifestResponse.json();
   if(!Array.isArray(registry.modules)||!registry.modules.length)throw new Error("ফিচার রেজিস্ট্রি খালি বা ভুল");
   const seen=new Set();
   for(const module of registry.modules){
    if(!/^manage-[a-z0-9-]+$/.test(module.id)||seen.has(module.id))throw new Error("ডুপ্লিকেট বা অবৈধ মডিউল আইডি");
    if(!module.title||(!module.permission&&!module.superAdminOnly))throw new Error(module.id+" মডিউলের অনুমতি নির্ধারিত হয়নি");
    seen.add(module.id);
   }
   const htmls=await Promise.all(registry.modules.map(async module=>{
    const response=await fetch("/admin/modules/"+module.id+".html",{cache:"no-store"});
    if(!response.ok)throw new Error(module.title+" (HTTP "+response.status+")");
    return {...module,html:await response.text()};
   }));
   const fragment=document.createDocumentFragment();
   for(const item of htmls){
    const template=document.createElement("template");template.innerHTML=item.html.trim();
    const section=template.content.firstElementChild;
    if(!section||section.id!==item.id||section.tagName!=="SECTION")throw new Error(item.title+" মডিউলের HTML কাঠামো সঠিক নয়");
    if(item.permission)section.dataset.adminPermission=item.permission;
    if(item.superAdminOnly)section.setAttribute("data-super-admin-only","");
    const shortcut=document.querySelector('.admin-shortcuts a[href="#'+item.id+'"]');
    if(shortcut){
     if(item.permission)shortcut.dataset.adminPermission=item.permission;
     if(item.superAdminOnly)shortcut.setAttribute("data-super-admin-only","");
     const label=shortcut.querySelector("b");
     if(label&&item.title)label.textContent=item.title;
    }
    fragment.append(template.content);
   }
   host.replaceChildren(fragment);
   window.QSS_ADMIN_MODULE_REGISTRY=Object.freeze(registry.modules.map(({id,title,permission,superAdminOnly})=>Object.freeze({id,title,permission,superAdminOnly:!!superAdminOnly})));
   const app=document.createElement("script");app.src="/assets/js/qss-app.js";
   app.onload=()=>document.dispatchEvent(new CustomEvent("qss:admin-modules-ready",{detail:{modules:registry.modules.length}}));
   app.onerror=()=>showError("মূল অ্যাপ্লিকেশন স্ক্রিপ্ট লোড হয়নি");
   document.body.appendChild(app);
  }catch(error){showError(error.message);console.error("QSS admin module loading failed",error);}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();