/* QSS Admin Module Loader — loads each admin feature from its own HTML file before the shared app initializes. */
(()=>{
 const moduleIds=["manage-questions","manage-paper-boards","manage-paper-classes","manage-paper-subjects","manage-answer-submissions","manage-answer-sales","manage-past-papers","manage-question-volumes","manage-answer-volumes","manage-paper-orders","manage-invoices","manage-paper-payments","manage-books","manage-users","manage-orders","manage-payments","manage-marhala","manage-categories","manage-promo","manage-homepage","manage-settings","manage-practice","manage-notifications","manage-audit","manage-support","manage-library","manage-reports","manage-admins"];
 const host=document.getElementById("admin-module-container");
 const showError=message=>{if(host)host.innerHTML='<div class="empty">অ্যাডমিন ফিচার লোড হয়নি: '+String(message).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</div>';};
 async function boot(){
  if(!host){showError("মডিউল কন্টেইনার পাওয়া যায়নি");return;}
  try{
   const htmls=await Promise.all(moduleIds.map(async id=>{
    const response=await fetch("/admin/modules/"+id+".html",{cache:"no-store"});
    if(!response.ok)throw new Error(id+" (HTTP "+response.status+")");
    return {id,html:await response.text()};
   }));
   const fragment=document.createDocumentFragment();
   for(const item of htmls){
    const template=document.createElement("template");template.innerHTML=item.html.trim();
    const section=template.content.firstElementChild;
    if(!section||section.id!==item.id)throw new Error(item.id+" মডিউলের HTML কাঠামো সঠিক নয়");
    fragment.append(template.content);
   }
   host.replaceChildren(fragment);
   const app=document.createElement("script");app.src="/assets/js/qss-app.js?v=20261228-admin-invoice";
   app.onload=()=>document.dispatchEvent(new CustomEvent("qss:admin-modules-ready",{detail:{modules:moduleIds.length}}));
   app.onerror=()=>showError("মূল অ্যাপ্লিকেশন স্ক্রিপ্ট লোড হয়নি");
   document.body.appendChild(app);
  }catch(error){showError(error.message);console.error("QSS admin module loading failed",error);}
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();
