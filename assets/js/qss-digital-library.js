(()=>{
"use strict";
const API="https://kyioyzhzcpbjsuohuvxi.supabase.co";
const KEY="sb_publishable_IXKpg3UvkvYWk61bwV-Kxw_n380BmI-";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const savedKey="qss-library-saved-v1";
let resources=[],showSaved=false;
const saved=()=>{try{return new Set(JSON.parse(localStorage.getItem(savedKey)||"[]"))}catch{return new Set()}};
const storeSaved=s=>localStorage.setItem(savedKey,JSON.stringify([...s]));
function fileUrl(path){if(!path)return "";return API+"/storage/v1/object/public/qss-library/"+path.split("/").map(encodeURIComponent).join("/")}
function resourceUrl(r){return r.external_url||fileUrl(r.storage_path)}
function typeLabel(t){return ({pdf:"PDF বই",ebook:"ই-বুক",article:"প্রবন্ধ",audio:"অডিও",link:"ওয়েব লিংক"})[t]||"রিসোর্স"}
function languageLabel(l){return ({bn:"বাংলা",ar:"আরবি",en:"ইংরেজি",ur:"উর্দু"})[l]||l||"ভাষা উল্লেখ নেই"}
async function load(){
 const response=await fetch(API+"/rest/v1/qss_library_resources?select=resource_id,title,author,category,description,language,resource_type,storage_path,external_url,cover_path,is_active,sort_order&is_active=eq.true&order=sort_order.asc,title.asc",{headers:{apikey:KEY,Authorization:"Bearer "+KEY}});
 if(!response.ok)throw new Error("লাইব্রেরি ডেটা পাওয়া যায়নি ("+response.status+")");
 resources=await response.json();
 const categories=[...new Set(resources.map(x=>x.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));
 $("qdl-category").innerHTML='<option value="">সকল ক্যাটাগরি</option>'+categories.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
 render();
}
function render(){
 const q=$("qdl-search").value.trim().toLocaleLowerCase("bn"),cat=$("qdl-category").value,type=$("qdl-type").value,lang=$("qdl-language").value,keep=saved();
 const rows=resources.filter(r=>(!showSaved||keep.has(r.resource_id))&&(!cat||r.category===cat)&&(!type||r.resource_type===type)&&(!lang||r.language===lang)&&(!q||[r.title,r.author,r.category,r.description,r.language].join(" ").toLocaleLowerCase("bn").includes(q)));
 $("qdl-count").textContent=rows.length+"টি রিসোর্স";
 $("qdl-saved-toggle").textContent=showSaved?"সব রিসোর্স দেখুন":"☆ সংরক্ষিত রিসোর্স ("+keep.size+")";
 $("qdl-list").innerHTML=rows.length?rows.map(r=>{const cover=r.cover_path?fileUrl(r.cover_path):"",url=resourceUrl(r),isSaved=keep.has(r.resource_id);return '<article class="qss-digital-card"><div class="qss-digital-cover">'+(cover?'<img src="'+esc(cover)+'" alt="" loading="lazy">':'<span>'+({pdf:"📕",ebook:"📘",article:"📄",audio:"🎧",link:"🔗"}[r.resource_type]||"📚")+'</span>')+'</div><div class="qss-digital-card-body"><span class="qss-digital-tag">'+esc(typeLabel(r.resource_type))+'</span><h3>'+esc(r.title)+'</h3><p class="qss-digital-author">'+esc(r.author||"লেখক উল্লেখ নেই")+'</p><p class="qss-digital-description">'+esc(r.description||"")+'</p><div class="qss-digital-card-meta">'+esc(r.category||"অন্যান্য")+' • '+esc(languageLabel(r.language))+'</div><div class="qss-digital-actions"><button type="button" class="btn btn-primary btn-small" data-open-resource="'+esc(r.resource_id)+'">পড়ুন / খুলুন</button><button type="button" class="btn btn-soft btn-small" data-save-resource="'+esc(r.resource_id)+'">'+(isSaved?"★ সংরক্ষিত":"☆ সংরক্ষণ")+'</button>'+(url?'<a class="btn btn-soft btn-small" href="'+esc(url)+'" target="_blank" rel="noopener" download>ডাউনলোড ↗</a>':"")+'</div></div></article>'}).join(""):'<div class="empty qss-digital-empty">এই ফিল্টারে কোনো প্রকাশিত রিসোর্স পাওয়া যায়নি।</div>';
}
function openReader(r){
 const url=resourceUrl(r);$("qdl-reader").hidden=false;$("qdl-reader-title").textContent=r.title;$("qdl-reader-meta").textContent=[r.author,r.category,languageLabel(r.language)].filter(Boolean).join(" • ");
 const body=$("qdl-reader-body");
 if(!url){body.innerHTML='<div class="empty">এই রিসোর্সের জন্য কোনো ফাইল বা লিংক যুক্ত করা হয়নি।</div>'}
 else if(r.resource_type==="pdf"||(/\.pdf(?:$|\?)/i).test(url)){body.innerHTML='<iframe class="qss-digital-pdf" title="'+esc(r.title)+'" src="'+esc(url)+'#toolbar=1&navpanes=0"></iframe>'}
 else if(r.resource_type==="audio"){body.innerHTML='<audio controls preload="metadata" src="'+esc(url)+'">আপনার ব্রাউজার অডিও চালাতে পারছে না।</audio>'}
 else if(r.resource_type==="article"){body.innerHTML='<div class="qss-digital-article">'+esc(r.description||"")+'</div><a class="btn btn-primary" href="'+esc(url)+'" target="_blank" rel="noopener">সম্পূর্ণ প্রবন্ধ খুলুন ↗</a>'}
 else {body.innerHTML='<div class="qss-digital-open-link"><p>এই রিসোর্সটি নতুন ট্যাবে খুলবে।</p><a class="btn btn-primary" href="'+esc(url)+'" target="_blank" rel="noopener">রিসোর্স খুলুন ↗</a></div>'}
 $("qdl-reader").scrollIntoView({behavior:"smooth",block:"start"});
}
$("qdl-search").addEventListener("input",render);
["qdl-category","qdl-type","qdl-language"].forEach(id=>$(id).addEventListener("change",render));
$("qdl-clear").addEventListener("click",()=>{$("qdl-search").value="";$("qdl-category").value="";$("qdl-type").value="";$("qdl-language").value="";showSaved=false;render()});
$("qdl-saved-toggle").addEventListener("click",()=>{showSaved=!showSaved;render()});
$("qdl-reader-close").addEventListener("click",()=>{$("qdl-reader").hidden=true;$("qdl-reader-body").innerHTML=""});
$("qdl-list").addEventListener("click",e=>{
 const open=e.target.closest("[data-open-resource]");if(open){const r=resources.find(x=>x.resource_id===open.dataset.openResource);if(r)openReader(r);return}
 const save=e.target.closest("[data-save-resource]");if(save){const set=saved(),id=save.dataset.saveResource;set.has(id)?set.delete(id):set.add(id);storeSaved(set);render()}
});
load().catch(e=>{$("qdl-count").textContent="লোড ব্যর্থ";$("qdl-list").innerHTML='<div class="empty">'+esc(e.message)+'</div>';console.error(e)});
})();