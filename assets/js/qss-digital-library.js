/* QSS Digital Library companion — keeps standalone library search functional */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=v=>{try{const u=new URL(String(v||""),location.origin);return /^https?:$/.test(u.protocol)?u.href:""}catch(_){return""}};
function render(){
 const host=$("public-library-resources"),input=$("library-search");if(!host)return;
 const rows=(window.cache&&Array.isArray(window.cache.qss_library_resources))?window.cache.qss_library_resources:[];
 const q=(input?.value||"").trim().toLocaleLowerCase();
 const found=rows.filter(r=>[r.title,r.author,r.description,r.resource_type].filter(Boolean).join(" ").toLocaleLowerCase().includes(q));
 host.innerHTML=found.length?found.map(r=>'<article class="paper-order-card"><h4>'+esc(r.title||"নামহীন রিসোর্স")+'</h4><p class="sub">'+esc(r.author||"লেখক উল্লেখ নেই")+' • '+esc(r.resource_type||"রিসোর্স")+'</p>'+(r.description?'<p class="sub">'+esc(r.description)+'</p>':"")+(safeUrl(r.external_url)?'<a class="btn btn-soft btn-small" href="'+esc(safeUrl(r.external_url))+'" target="_blank" rel="noopener noreferrer">দেখুন</a>':"")+'</article>').join(""):'<div class="empty">'+(rows.length?"কোনো মিল পাওয়া যায়নি।":"লাইব্রেরিতে এখনো কোনো রিসোর্স প্রকাশিত হয়নি।")+'</div>';
}
function init(){
 const input=$("library-search");if(!input)return;
 input.addEventListener("input",render);
 const original=window.loadPublic;
 if(typeof original==="function"&&!window.__qssDigitalLibraryLoadWrapped){
  window.__qssDigitalLibraryLoadWrapped=true;
  window.loadPublic=async function(){const result=await original.apply(this,arguments);render();return result};
 }
 if(window.cache&&window.cache.qss_library_resources?.length)render();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();