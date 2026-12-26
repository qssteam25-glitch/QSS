(()=>{
"use strict";
const SUPABASE_URL="https://kyioyzhzcpbjsuohuvxi.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_IXKpg3UvkvYWk61bwV-Kxw_n380BmI-";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normalize=v=>String(v||"").toLowerCase().replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[.,!?;:()[\]{}"'“”‘’]/g," ").replace(/\s+/g," ").trim();
const stop=new Set(["চাই","দরকার","দেখাও","দেখতে","খুঁজে","খুঁজুন","প্লিজ","আমাকে","এর","একটি","কোন","কোনো","এবং","সকল","সব","প্রশ্নপত্র","প্রশ্ন","কিতাব","বই","উত্তর","উত্তরপত্র"]);
let records=[];
async function loadTable(table,query){
 const url=SUPABASE_URL+"/rest/v1/"+table+"?"+query;
 const r=await fetch(url,{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+SUPABASE_ANON_KEY}});
 if(!r.ok)throw Error(table+" "+r.status);
 return r.json();
}
async function loadData(){
 const specs=[
  ["books","select=*&is_active=eq.true&order=book_name.asc","বই ও শিক্ষাসামগ্রী",x=>x.book_name,[x=>x.category,x=>x.marhala_id],"/index.html#resources"],
  ["questions","select=*&status=eq.answered&order=created_at.desc","প্রকাশিত প্রশ্নোত্তর",x=>x.question,[x=>x.answer,x=>x.marhala],"/index.html#public-answers"],
  ["qss_library_resources","select=*&is_active=eq.true&order=sort_order.asc","ডিজিটাল লাইব্রেরি",x=>x.title,[x=>x.author,x=>x.category,x=>x.description],"/index.html#digital-library"],
  ["qss_past_papers","select=*&is_published=eq.true&order=exam_year.desc","বিগত বছরের প্রশ্ন",x=>x.subject_name||x.title,[x=>x.exam_year,x=>x.board_name,x=>x.class_name,x=>x.paper_type],"/user_dashboard.html#member-past-papers"],
  ["qss_paper_volumes","select=*&is_published=eq.true&order=exam_year.desc","প্রকাশিত ভলিউম",x=>x.title||x.volume_name||x.subject_name,[x=>x.exam_year,x=>x.board_name,x=>x.class_name,x=>x.volume_type],"/user_dashboard.html#member-question-volumes"]
 ];
 const results=await Promise.all(specs.map(async s=>{try{return {spec:s,rows:await loadTable(s[0],s[1])}}catch(e){console.warn("QSS search source unavailable:",s[0],e);return {spec:s,rows:[]}}}));
 records=results.flatMap(({spec,rows})=>rows.map(row=>({type:spec[2],title:spec[3](row)||"শিরোনাম নেই",detail:spec[4].map(fn=>fn(row)).filter(Boolean).join(" • "),haystack:[spec[3](row),...spec[4].map(fn=>fn(row))].join(" "),href:spec[0]==="qss_paper_volumes"&&row.volume_type==="answer"?"/user_dashboard.html#member-answer-volumes":spec[5]})));
}
function search(){
 const raw=$("qss-smart-query").value.trim(),out=$("qss-smart-results");
 if(!raw){out.innerHTML='<p class="sub">অনুসন্ধানের জন্য একটি শব্দ বা বাক্য লিখুন।</p>';return}
 const tokens=normalize(raw).split(/\s+/).filter(x=>x.length>1&&!stop.has(x));
 const found=records.map(r=>{const hay=normalize(r.haystack);let score=0;tokens.forEach(t=>{if(hay.includes(t))score+=t.length>3?3:2});return {...r,score}}).filter(x=>x.score>0).sort((a,b)=>b.score-a.score);
 const unique=[...new Map(found.map(x=>[x.type+"|"+x.title+"|"+x.detail,x])).values()].slice(0,50);
 out.innerHTML=unique.length?'<div class="qss-smart-result-count">'+unique.length+'টি প্রাসঙ্গিক ফলাফল</div>'+unique.map(x=>'<a class="qss-smart-result" href="'+x.href+'"><span class="qss-smart-result-type">'+esc(x.type)+'</span><b>'+esc(x.title)+'</b><small>'+esc(x.detail)+'</small><span class="qss-smart-result-arrow">দেখুন →</span></a>').join(""):'<div class="empty">কোনো মিল পাওয়া যায়নি। বানান বা অনুসন্ধানের শব্দ পরিবর্তন করে আবার চেষ্টা করুন।</div>';
}
$("qss-smart-form").addEventListener("submit",e=>{e.preventDefault();search()});
$("qss-smart-query").addEventListener("input",e=>{if(!e.target.value.trim())$("qss-smart-results").innerHTML='<p class="sub">আপনার প্রয়োজনীয় বিষয় লিখে অনুসন্ধান করুন।</p>'});
document.addEventListener("click",e=>{const b=e.target.closest("[data-smart-example]");if(!b)return;$("qss-smart-query").value=b.dataset.smartExample;search();$("qss-smart-query").focus()});
loadData().then(()=>{const params=new URLSearchParams(location.search),q=params.get("q");if(q){$("qss-smart-query").value=q;search()}}).catch(e=>{$("qss-smart-results").innerHTML='<div class="empty">অনুসন্ধান ডেটা লোড করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।</div>';console.error(e)});
})();