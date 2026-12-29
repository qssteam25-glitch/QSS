/* QSS Admin Module Loader — each feature loads independently; one failed module never blocks the rest. */
(()=>{
 const moduleIds=["manage-questions","manage-paper-boards","manage-paper-classes","manage-paper-subjects","manage-answer-submissions","manage-answer-sales","manage-past-papers","manage-question-volumes","manage-answer-volumes","manage-paper-orders","manage-invoices","manage-paper-payments","manage-books","manage-users","manage-orders","manage-payments","manage-marhala","manage-categories","manage-promo","manage-homepage","manage-settings","manage-practice","manage-notifications","manage-audit","manage-support","manage-library","manage-reports","manage-admins"];
 const host=document.getElementById("admin-module-container");
 const esc=value=>String(value).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 async function loadOne(id){
  try{
   const response=await fetch("/admin/modules/"+id+".html",{cache:"no-store"});
   if(!response.ok)throw new Error("HTTP "+response.status);
   const html=await response.text();
   const template=document.createElement("template");template.innerHTML=html.trim();
   const section=template.content.firstElementChild;
   if(!section||section.id!==id)throw new Error("মডিউলের HTML কাঠামো সঠিক নয়");
   return {id,content:template.content};
  }catch(error){
   console.error("QSS module failed:",id,error);
   const template=document.createElement("template");
   template.innerHTML='<section class="panel" id="'+id+'"><h3>'+esc(id)+'</h3><div class="empty">এই ফিচারটি এখন লোড হয়নি। অন্য ফিচারগুলো ব্যবহার করতে পারবেন। <button type="button" data-qss-module-retry="'+id+'">আবার চেষ্টা করুন</button></div></section>';
   return {id,content:template.content,failed:true};
  }
 }
 async function boot(){
  if(!host){console.error("QSS admin module container missing");return;}
  const results=await Promise.all(moduleIds.map(loadOne));
  const fragment=document.createDocumentFragment();
  results.forEach(item=>fragment.append(item.content));
  host.replaceChildren(fragment);
  host.addEventListener("click",async event=>{
   const button=event.target.closest("[data-qss-module-retry]");
   if(!button)return;
   const id=button.getAttribute("data-qss-module-retry");
   if(!moduleIds.includes(id))return;
   button.disabled=true;button.textContent="লোড হচ্ছে…";
   const item=await loadOne(id);
   const old=document.getElementById(id);
   if(old)old.replaceWith(item.content);
  });
  const app=document.createElement("script");
  app.src="/assets/js/qss-app.js?v=20261230-admin-session1";
  app.onload=()=>document.dispatchEvent(new CustomEvent("qss:admin-modules-ready",{detail:{modules:moduleIds.length,failed:results.filter(x=>x.failed).map(x=>x.id)}}));
  app.onerror=()=>{const note=document.createElement("div");note.className="empty";note.textContent="মূল অ্যাপ্লিকেশন স্ক্রিপ্ট লোড হয়নি। পেজ রিফ্রেশ করুন।";host.prepend(note);};
  document.body.appendChild(app);
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();