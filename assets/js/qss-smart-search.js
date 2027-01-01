/* QSS Smart Search — public catalogue search */
(function(){
"use strict";
const URL=window.QSS_SUPABASE_URL||"https://kyioyzhzcpbjsuohuvxi.supabase.co";
const KEY=window.QSS_SUPABASE_ANON_KEY||"";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=v=>{try{const u=new URL(String(v||""),location.origin);return /^https?:$/.test(u.protocol)?u.href:""}catch(_){return""}};
let catalog=[];
async function fetchRows(table,query){
 try{const r=await fetch(URL+"/rest/v1/"+table+"?"+query,{headers:{apikey:KEY,Authorization:"Bearer "+KEY}});if(!r.ok)throw Error("HTTP "+r.status);const d=await r.json();return Array.isArray(d)?d:[]}catch(e){console.warn("QSS smart search:",table,e);return[]}
}
async function load(){
 const [books,library,questions]=await Promise.all([
 fetchRows("books","select=*&is_active=eq.true&order=book_name.asc&limit=500"),
 fetchRows("qss_library_resources","select=*&is_active=eq.true&order=created_at.desc&limit=500"),
 fetchRows("questions","select=*&status=eq.answered&order=created_at.desc&limit=500")
 ]);
 catalog=[
 ...books.map(x=>({type:"বই",title:x.book_name||x.title||"নামহীন বই",detail:[x.category,x.description].filter(Boolean).join(" • "),url:safeUrl(x.file_url)})),
 ...library.map(x=>({type:"লাইব্রেরি",title:x.title||"নামহীন রিসোর্স",detail:[x.author,x.resource_type,x.description].filter(Boolean).join(" • "),url:safeUrl(x.external_url)})),
 ...questions.filter(x=>String(x.answer||"").trim()).map(x=>({type:"প্রশ্নোত্তর",title:x.question||"প্রকাশিত প্রশ্ন",detail:String(x.answer||"").slice(0,260),url:"/public-qa.html"}))
 ];
 const q=($("qss-smart-search-input")?.value||"").trim();if(q)search(q);
}
function search(value){
 const q=value.trim().toLocaleLowerCase();const host=$("qss-smart-search-results"),meta=$("qss-smart-search-meta");if(!host||!meta)return;
 if(!q){meta.textContent="অনুসন্ধানের জন্য লিখুন।";host.innerHTML="";return}
 const rows=catalog.filter(x=>(x.title+" "+x.detail+" "+x.type).toLocaleLowerCase().includes(q));
 meta.textContent=rows.length.toLocaleString("bn-BD")+"টি ফলাফল পাওয়া গেছে";
 host.innerHTML=rows.length?rows.map(x=>'<article class="search-card"><span class="search-tag">'+esc(x.type)+'</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.detail||"বিস্তারিত তথ্য নেই")+'</p>'+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">খুলুন ↗</a>':"")+'</article>').join(""):'<div class="search-empty">কোনো ফলাফল পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।</div>';
}
function init(){
 const form=$("qss-smart-search-form"),input=$("qss-smart-search-input");if(!form||!input)return;
 form.addEventListener("submit",e=>{e.preventDefault();search(input.value)});
 input.addEventListener("input",()=>search(input.value));
 load();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();