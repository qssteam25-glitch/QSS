
(()=>{const sync=()=>{const h=document.querySelector("body>header"),n=document.querySelector("body>nav");if(h)document.documentElement.style.setProperty("--qss-header-height",h.getBoundingClientRect().height+"px");if(n)document.documentElement.style.setProperty("--qss-nav-height",n.getBoundingClientRect().height+"px")};sync();if("ResizeObserver" in window){const ro=new ResizeObserver(sync);const h=document.querySelector("body>header"),n=document.querySelector("body>nav");if(h)ro.observe(h);if(n)ro.observe(n)}window.addEventListener("resize",sync,{passive:true});})();

;

const SUPABASE_URL="https://kyioyzhzcpbjsuohuvxi.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_IXKpg3UvkvYWk61bwV-Kxw_n380BmI-";
let adminSession=null, memberSession=null, cache={books:[],marhala:[],categories:[],questions:[],users:[],orders:[],payments:[],promo_codes:[],settings:[],paper_subjects:[],question_paper_orders:[],answer_submissions:[]};
// Short-lived GET cache: deduplicates overlapping reads and avoids immediate refetches after navigation.
const qssApiGetCache=new Map(),qssApiGetPending=new Map(),qssApiCacheVersions=new Map();
const QSS_API_CACHE_TTL=10000;
const $=id=>document.getElementById(id), token=()=>adminSession?.access_token||memberSession?.access_token||SUPABASE_ANON_KEY;
const ADMIN_PERMISSIONS=[["members","সদস্য ও অনুমোদন"],["invoices","ইনভয়েস ব্যবস্থাপনা"],["questions","প্রশ্ন ব্যবস্থাপনা"],["books","বই, ক্যাটাগরি ও মারহালা"],["boards","বোর্ড ব্যবস্থাপনা"],["classes","শ্রেণি ব্যবস্থাপনা"],["subjects","বিষয় ও মূল্য"],["submissions","উত্তরপত্র জমা"],["sales","তৈরি উত্তরপত্র বিক্রয়"],["paper_orders","প্রশ্নপত্র অর্ডার"],["orders","অর্ডার"],["payments","পেমেন্ট"],["promo_codes","প্রোমো কোড"],["settings","সাইট সেটিংস"],["audit_logs","অডিট লগ"],["support","সহায়তা টিকিট"],["digital_library","ডিজিটাল লাইব্রেরি"],["reports","রিপোর্ট"],["notifications","নোটিফিকেশন"],["practice","অনুশীলনী প্রশ্ন ব্যাংক"],["past_papers","বিগত বছরের প্রশ্ন ও ভলিউম"]];
const adminPermissionForPanel={"manage-users":"members","manage-questions":"questions","manage-books":"books","manage-paper-boards":"boards","manage-paper-classes":"classes","manage-paper-subjects":"subjects","manage-answer-submissions":"submissions","manage-answer-sales":"sales","manage-member-demands":"sales","manage-paper-orders":"paper_orders","manage-invoices":"invoices","manage-past-papers":"past_papers","manage-question-volumes":"past_papers","manage-answer-volumes":"past_papers","manage-paper-payments":"settings","manage-orders":"orders","manage-payments":"payments","manage-marhala":"books","manage-categories":"books","manage-promo":"promo_codes","manage-settings":"settings","manage-notifications":"notifications","manage-practice":"practice","manage-audit":"audit_logs","manage-support":"support","manage-library":"digital_library","manage-reports":"reports"};
const isSuperAdmin=()=>adminSession?.user?.app_metadata?.role==="super_admin";
const hasAdminPermission=p=>isSuperAdmin()||adminSession?.user?.app_metadata?.permissions?.[p]===true;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const qssNormalizePhoneDigits=value=>String(value??"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g,"");
const qssNormalizeSearch=v=>String(v??"").toLocaleLowerCase().replace(/[০১২৩৪৫৬৭৮৯]/g,d=>"0123456789"["০১২৩৪৫৬৭৮৯".indexOf(d)]).replace(/[٠١٢٣٤٥٦٧٨٩]/g,d=>"0123456789"["٠١٢٣٤٥٦٧٨٩".indexOf(d)]).replace(/[\s_.:,()-]/g,"");
function qssMemberCode(userId){const user=(cache.users||[]).find(u=>String(u.user_id)===String(userId));return user?.member_code||"কোড তৈরি হয়নি";}
async function api(table,method="GET",params="",body=null){
 const safeAnswerVolumeLink=table==="qss_answer_volume_items"&&method==="POST";
 if(safeAnswerVolumeLink)params=[params,"on_conflict=volume_id,submission_id"].filter(Boolean).join("&");
 const identity=adminSession?.user?.id||memberSession?.user?.id||"public";
 const cacheKey=identity+"|"+table+"|"+params;
 if(method==="GET"){
  const cached=qssApiGetCache.get(cacheKey);
  if(cached&&Date.now()-cached.time<QSS_API_CACHE_TTL)return cached.data;
  if(qssApiGetPending.has(cacheKey))return qssApiGetPending.get(cacheKey);
 }
 const request=(async()=>{
  const url=SUPABASE_URL+"/rest/v1/"+table+(params?"?"+params:"");
  const prefer=safeAnswerVolumeLink?"resolution=ignore-duplicates,return=minimal":"return=minimal";
  const send=()=>fetch(url,{method,headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json",Prefer:prefer},...(body!==null?{body:JSON.stringify(body)}:{})});
  let res=await send();
  if(res.status===401&&adminSession?.refresh_token&&await refreshAdminSession())res=await send();else if(res.status===401&&memberSession?.refresh_token&&await refreshMemberSession())res=await send();
  if(!res.ok){if((res.status===401||res.status===403)&&method==="GET"&&adminSession?.user?.app_metadata?.role==="admin")return [];throw new Error((await res.text()).slice(0,300)||res.statusText);}
  if(res.status===204)return null;
  const payload=await res.text(),data=payload?JSON.parse(payload):null;
  if(method==="GET"){
   if((qssApiCacheVersions.get(table)||0)===versionAtStart&&data!==null){
    qssApiGetCache.set(cacheKey,{time:Date.now(),data});
    if(qssApiGetCache.size>120)qssApiGetCache.delete(qssApiGetCache.keys().next().value);
   }
  }else{
   qssApiCacheVersions.set(table,(qssApiCacheVersions.get(table)||0)+1);
   for(const key of qssApiGetCache.keys())if(key.includes("|"+table+"|"))qssApiGetCache.delete(key);
  }
  return data;
 })();
 const versionAtStart=qssApiCacheVersions.get(table)||0;
 if(method!=="GET")return request;
 qssApiGetPending.set(cacheKey,request);
 try{return await request;}finally{if(qssApiGetPending.get(cacheKey)===request)qssApiGetPending.delete(cacheKey);}
}
const cfg={
 books:{title:"বই",key:"book_id",fields:[["book_id","বই আইডি","text",true],["book_name","বইয়ের নাম","text",true],["marhala_id","মারহালা আইডি","text"],["price","মূল্য","number",true],["file_url","ফাইল/ডাউনলোড URL","url"],["is_active","সক্রিয়","checkbox"],["category","ক্যাটাগরি","text"]]},
 paper_boards:{title:"বোর্ড",key:"board_id",fields:[["board_id","বোর্ড কোড","text",true],["board_name","বোর্ডের নাম","text",true],["sort_order","ক্রম","number",true],["is_active","সক্রিয়","checkbox"]]},
 paper_classes:{title:"শ্রেণি / মারহালা",key:"class_id",fields:[["class_id","শ্রেণি কোড","text",true],["board_name","বোর্ড","text",true],["madrasa_gender","ধরন","select",true,["male","female"]],["class_name","শ্রেণির নাম","text",true],["sort_order","ক্রম","number",true],["is_active","সক্রিয়","checkbox"]]},
 paper_subjects:{title:"প্রশ্নপত্রের বিষয়",key:"subject_id",fields:[["subject_id","বিষয় আইডি (ইংরেজি কোড)","text",true],["board","বোর্ড","text",true],["madrasa_gender","মাদ্রাসার ধরন (male/female)","select",true,["male","female"]],["class_name","শ্রেণী","text",true],["subject_name","বিষয়ের নাম","text",true],["price","মূল্য (৳)","number",true],["is_active","সক্রিয়","checkbox"]]},
 marhala:{title:"মারহালা",key:"marhala_id",fields:[["marhala_id","মারহালা আইডি","text",true],["marhala_name","মারহালার নাম","text",true],["description","বিবরণ","textarea"]]},
 categories:{title:"ক্যাটাগরি",key:"category_id",fields:[["category_id","ক্যাটাগরি আইডি","text",true],["category_name","ক্যাটাগরির নাম","text",true],["description","বিবরণ","textarea"]]},
 promo_codes:{title:"প্রোমো কোড",key:"promo_code",fields:[["promo_code","কোড","text",true],["discount_type","ডিসকাউন্ট ধরন (percent/fixed)","text",true],["discount_value","ডিসকাউন্ট মান","number",true],["expiry_date","মেয়াদ শেষ","date"],["is_active","সক্রিয়","checkbox"]]},
 settings:{title:"সেটিং",key:"key",fields:[["key","সেটিং কী","text",true],["value","মান","textarea"]]},
 users:{title:"ব্যবহারকারী",key:"user_id",fields:[["name","নাম","text"],["mobile","মোবাইল","text"],["email","ইমেইল","email"],["marhala","মারহালা","text"],["status","স্ট্যাটাস","text"],["is_active","সক্রিয়","checkbox"]]},
 orders:{title:"অর্ডার",key:"order_id",fields:[["payment_status","পেমেন্ট স্ট্যাটাস","select",true,["Pending","Paid","Cancelled"]],["payment_method","পেমেন্ট মাধ্যম","text"],["transaction_id","ট্রানজেকশন আইডি","text"],["download_link","ডাউনলোড লিংক","url"],["delivery_status","ডেলিভারি স্ট্যাটাস","select",false,["Pending","Delivered","Cancelled"]]]},
 payments:{title:"পেমেন্ট",key:"payment_id",fields:[["status","পেমেন্ট স্ট্যাটাস","select",true,["Pending","Paid","Failed","Refunded"]],["method","মাধ্যম","text"],["transaction_id","ট্রানজেকশন আইডি","text"]]}
};
function showNotice(msg){$("sync-status").textContent=msg}
function tableHTML(table,rows){
 const c=cfg[table];if(!rows.length)return '<div class="empty">কোনো তথ্য পাওয়া যায়নি।</div>';
 const cols=[...c.fields.map(f=>f[0]),...(table==="users"?["code"]:table==="paper_subjects"?["book_code"]:[])];
 return '<div class="toolbar"><input data-search="'+table+'" placeholder="খুঁজুন..."><span class="status">'+rows.length+'টি রেকর্ড</span></div><div class="table-wrap"><table><thead><tr>'+cols.map(k=>'<th>'+esc((c.fields.find(f=>f[0]===k)?.[1]||(k==="code"?"স্থায়ী সদস্য আইডি":k==="book_code"?"স্বয়ংক্রিয় ইউনিক কিতাব কোড":k)))+'</th>').join('')+'<th>অ্যাকশন</th></tr></thead><tbody>'+rows.map((r,i)=>'<tr>'+cols.map(k=>'<td>'+ (typeof r[k]==="boolean"?'<span class="badge '+(r[k]?'ok':'off')+'">'+(r[k]?'সক্রিয়':'বন্ধ')+'</span>':esc(k==="code"?(r.code||r.member_code||"—"):r[k]))+'</td>').join('')+'<td><button class="btn btn-soft btn-small" data-edit="'+table+'" data-index="'+i+'">সম্পাদনা</button> '+(table!=="users"&&table!=="orders"&&table!=="payments"?'<button class="btn btn-danger btn-small" data-delete="'+table+'" data-index="'+i+'">মুছুন</button>':'')+'</td></tr>').join('')+'</tbody></table></div>';
}
function renderTables(){
 for(const t of Object.keys(cfg)){const el=$("table-"+t);if(el)el.innerHTML=tableHTML(t,cache[t]||[])}
 renderAdminQuestions();renderUserApprovals();
}
function renderUserApprovals(){
 const pending=cache.users.filter(u=>String(u.status||"").toLowerCase()==="pending"||(!u.is_active&&String(u.status||"").toLowerCase()!=="rejected"));
 $("pending-user-count").textContent=pending.length+"টি অপেক্ষমাণ";
 $("user-approval-queue").innerHTML=pending.length?pending.map(u=>'<article class="question"><h3>'+esc(u.name||"নাম নেই")+'</h3><p>ইমেইল: '+esc(u.email||"—")+' • মোবাইল: '+esc(u.mobile||"—")+' • আবেদন: '+new Date(u.created_date).toLocaleString("bn-BD")+'</p><div class="toolbar"><button class="btn btn-primary btn-small" data-user-approve="'+esc(u.user_id)+'">Approve / অনুমোদন</button><button class="btn btn-danger btn-small" data-user-reject="'+esc(u.user_id)+'">Reject / বাতিল</button></div></article>').join(""):'<div class="empty">কোনো অপেক্ষমাণ আবেদন নেই।</div>';
}
function renderAdminQuestions(){
 $("admin-questions").innerHTML=cache.questions.length?cache.questions.map(q=>'<article class="question"><h3>'+esc(q.question)+'</h3><p>'+esc(q.name||"নাম নেই")+' • '+esc(q.marhala||"মারহালা নেই")+' • '+new Date(q.created_at).toLocaleString("bn-BD")+'</p><div class="field"><label>উত্তর</label><textarea id="answer-'+q.id+'">'+esc(q.answer||"")+'</textarea></div><div class="toolbar"><select id="qstatus-'+q.id+'"><option value="pending" '+(q.status==="pending"?"selected":"")+'>Pending</option><option value="answered" '+(q.status==="answered"?"selected":"")+'>Answered / প্রকাশ</option></select><button class="btn btn-primary btn-small" data-answer="'+q.id+'">উত্তর সংরক্ষণ</button><button class="btn btn-danger btn-small" data-qdelete="'+q.id+'">মুছুন</button></div></article>').join(''):'<div class="empty">কোনো প্রশ্ন নেই।</div>';
}
let qssSlideIndex=0,qssSlideTimer=null;
function renderHomepageContent(){
 const rows=(cache.qss_homepage_content||[]).filter(x=>x.is_active);
 const slides=rows.filter(x=>x.content_type==="slide").sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const notices=rows.filter(x=>x.content_type==="notice").sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const stats=rows.filter(x=>x.content_type==="stat").sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const links=rows.filter(x=>x.content_type==="website_link").sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const slider=$("qss-home-slider");
 if(slider){
  const slide=slides.length?slides[qssSlideIndex%slides.length]:null;
  const title=slide?.title||"জ্ঞান অর্জন হোক সহজ, সুন্দর ও সবার জন্য";
  const body=slide?.body||"প্রয়োজনীয় বই, শিক্ষাসামগ্রী এবং প্রশ্নের নির্ভরযোগ্য সমাধান—একটি সহজ প্ল্যাটফর্মে।";
  const image=slide?.media_url&&(slide.media_url.startsWith("https://")||slide.media_url.startsWith("http://"))?'<img class="qss-slide-bg" src="'+esc(slide.media_url)+'" alt="">':"";
  const copy=slider.querySelector(".qss-slide-copy");
  if(copy)copy.innerHTML=image+'<span class="eyebrow">WELCOME TO QSS</span><h2>'+esc(title)+'</h2><p>'+esc(body)+'</p><div class="hero-cta"><a class="btn btn-primary" href="#resources">📚 বই ও রিসোর্স দেখুন</a><a class="btn btn-green" href="#ask">💬 প্রশ্ন জমা দিন</a></div>';
  const dots=$("qss-slide-dots");if(dots)dots.innerHTML=slides.map((x,i)=>'<button type="button" class="'+(i===qssSlideIndex?"active":"")+'" data-slide-index="'+i+'" aria-label="স্লাইড '+(i+1)+'"></button>').join("");
  slider.querySelectorAll("[data-slide-prev],[data-slide-next]").forEach(b=>b.hidden=slides.length<2);
  if(qssSlideTimer)clearInterval(qssSlideTimer);qssSlideTimer=null;
  if(slides.length>1)qssSlideTimer=setInterval(()=>{qssSlideIndex=(qssSlideIndex+1)%slides.length;renderHomepageContent()},6000);
 }
 const ticker=$("qss-ticker-track");if(ticker)ticker.textContent=notices.length?notices.map(x=>x.title+" — "+(x.body||"")).join("　 ✦　 "):"QSS-এর সকল শিক্ষামূলক আপডেট ও ঘোষণা এখানে প্রকাশিত হবে।";
 const archive=$("qss-notice-archive");if(archive)archive.innerHTML=notices.length?notices.slice(0,8).map(n=>'<article class="qss-notice-item"><b>'+esc(n.title)+'</b><p>'+esc(n.body||"")+'</p><time>'+new Date(n.created_at).toLocaleDateString("bn-BD")+'</time></article>').join(""):'<p class="sub">এখনো কোনো নোটিশ প্রকাশ করা হয়নি।</p>';
 const linkBox=$("qss-important-links");
 if(linkBox){const valid=links.filter(x=>/^https?:\/\//i.test(x.link_url||""));linkBox.innerHTML=valid.length?valid.map(x=>'<a class="qss-important-link" href="'+esc(x.link_url)+'" target="_blank" rel="noopener noreferrer"><b>↗ '+esc(x.title)+'</b>'+(x.body?'<small>'+esc(x.body)+'</small>':'')+'</a>').join(""):'<p class="sub">এখনো কোনো গুরুত্বপূর্ণ লিংক যোগ করা হয়নি।</p>';}
 const totals=cache.qss_homepage_stats||{};
 const fallback=[{title:"মোট সদস্য",value:Number(totals.members)||0},{title:"জমা প্রশ্ন",value:Number(totals.questions)||0},{title:"জমা উত্তরপত্র",value:Number(totals.answers)||0},{title:"প্রকাশিত প্রশ্নোত্তর",value:Number(totals.published_questions)||0},{title:"সক্রিয় বই",value:Number(totals.books)||0},{title:"ডিজিটাল কিতাব",value:Number(totals.library)||0},{title:"প্রশ্নপত্র অর্ডার",value:Number(totals.paper_orders)||0}];
 const customStats=stats.filter(x=>x.title&&x.metric_value!==null&&x.metric_value!==undefined&&x.metric_value!=="");const data=customStats.length?customStats.map(x=>({title:x.title,value:Math.max(0,Number(x.metric_value)||0)})):fallback;
 const statBox=$("qss-home-stats");if(statBox)statBox.innerHTML=data.map(x=>'<div class="qss-stat-tile"><strong>'+Number(x.value).toLocaleString("bn-BD")+'</strong><span>'+esc(x.title)+'</span></div>').join("");
 const chart=$("qss-home-chart");if(chart){const max=Math.max(1,...data.map(x=>x.value));chart.innerHTML=data.some(x=>x.value>0)?data.map(x=>{const h=x.value>0?Math.max(8,Math.round(x.value/max*100)):0;return '<div class="qss-chart-bar"><b>'+Number(x.value).toLocaleString("bn-BD")+'</b><i style="height:'+h+'%"></i><span>'+esc(x.title)+'</span></div>'}).join(""):'<div class="qss-chart-empty">তথ্য যোগ হলে এখানে স্তম্ভ পরিসংখ্যান দেখা যাবে।</div>'}
  renderHomepageTrend();
}
function renderHomepageTrend(){const box=$("qss-home-trend");if(!box)return;const rows=cache.qss_homepage_trends||[];if(!rows.length){box.innerHTML='<p class="sub">এখনো মাসভিত্তিক তথ্য পাওয়া যায়নি।</p>';return;}const keys=[["members","members"],["questions","questions"],["answers","answers"]],max=Math.max(1,...rows.flatMap(r=>keys.map(k=>Number(r[k[0]])||0)));if(!rows.some(r=>keys.some(k=>(Number(r[k[0]])||0)>0))){box.innerHTML='<p class="sub" style="grid-column:1/-1;text-align:center;align-self:center">তথ্য যুক্ত হলে মাসভিত্তিক স্তম্ভচিত্র এখানে দেখা যাবে।</p>';return;}box.innerHTML=rows.map(r=>{const label=new Date(r.month+"-01T00:00:00").toLocaleDateString("bn-BD",{month:"short"});return '<div class="qss-trend-month"><div class="qss-trend-bars">'+keys.map(k=>{const v=Number(r[k[0]])||0,h=v?Math.max(3,Math.round(v/max*100)):0;return '<div class="qss-trend-bar '+k[1]+'" style="height:'+h+'%" title="'+(k[1]==="members"?"সদস্য":k[1]==="questions"?"প্রশ্ন":"উত্তরপত্র")+': '+v.toLocaleString("bn-BD")+'"></div>'}).join("")+'</div><span>'+label+'</span></div>'}).join("");}

function renderAdminHomepageContent(){
 const box=$("qss-admin-home-content");if(!box)return;const rows=cache.qss_homepage_content||[];
 box.innerHTML=rows.length?rows.map(x=>'<article class="qss-admin-content-row"><div><b>'+({slide:"🖼️ স্লাইডার",notice:"📢 নোটিশ",stat:"📊 পরিসংখ্যান",website_link:"🌐 গুরুত্বপূর্ণ লিংক"}[x.content_type]||"কনটেন্ট")+' — '+esc(x.title)+'</b><p>'+(x.is_active?"প্রকাশিত":"অপ্রকাশিত")+' • ক্রম '+esc(x.sort_order)+'</p><p>'+esc(x.body||"")+'</p></div><div class="toolbar"><button type="button" class="btn btn-soft btn-small" data-home-edit="'+x.content_id+'">সম্পাদনা</button><button type="button" class="btn btn-soft btn-small" data-home-toggle="'+x.content_id+'" data-active="'+(!x.is_active)+'">'+(x.is_active?"অপ্রকাশিত করুন":"প্রকাশ করুন")+'</button><button type="button" class="btn btn-danger btn-small" data-home-delete="'+x.content_id+'">মুছুন</button></div></article>').join(""):'<div class="empty">এখনো কোনো হোমপেজ কনটেন্ট যোগ করা হয়নি।</div>';
}
function resetHomepageForm(){const form=$("qss-home-content-form");if(!form)return;form.reset();$("home-content-id").value="";$("home-content-active").checked=true;$("home-content-order").value="0";$("home-content-save").textContent="সংরক্ষণ করুন";}
function renderPublic(){
 const q=$("public-book-search").value.toLowerCase(),m=$("public-marhala").value;
 const books=cache.books.filter(b=>b.is_active&&(!q||b.book_name.toLowerCase().includes(q)||String(b.category||"").toLowerCase().includes(q))&&(!m||b.marhala_id===m));
 $("book-total").textContent=books.length+"টি বই";
 $("public-books").innerHTML=books.length?books.map(b=>'<article class="question"><span class="badge ok">'+esc(b.category||"শিক্ষাসামগ্রী")+'</span><h3>'+esc(b.book_name)+'</h3><p>মারহালা: '+esc(b.marhala_id||"সকল")+' • মূল্য: ৳'+esc(b.price)+'</p>'+(b.file_url?'<a class="btn btn-soft btn-small" data-qss-download data-type="book" data-id="'+esc(b.book_id)+'" data-label="'+esc(b.book_name)+'" href="'+esc(b.file_url)+'" target="_blank" rel="noopener">বই দেখুন / ডাউনলোড ↗</a>':'')+(memberSession?' <button type="button" class="btn btn-soft btn-small" data-favorite-add data-type="book" data-id="'+esc(b.book_id)+'" data-label="'+esc(b.book_name)+'">☆ সংরক্ষণ</button>':'')+'</article>').join(''):'<div class="empty">এখনো কোনো সক্রিয় বই প্রকাশ করা হয়নি।</div>';
 $("public-questions").innerHTML=cache.questions.filter(x=>x.status==="answered"&&x.answer).slice().reverse().map(x=>'<article class="question"><h3>'+esc(x.question)+'</h3><p>'+esc(x.name||"শিক্ষার্থী")+' • '+esc(x.marhala||"")+'</p><div class="answer">'+esc(x.answer)+'</div></article>').join('')||'<div class="empty">প্রকাশিত প্রশ্নোত্তর এখনো নেই।</div>';
 $("answer-count").textContent=cache.questions.filter(x=>x.status==="answered").length+"টি উত্তর";
 const opts='<option value="">সকল মারহালা</option>'+cache.marhala.map(x=>'<option value="'+esc(x.marhala_id)+'">'+esc(x.marhala_name)+'</option>').join('');
 const selectedMarhala=$("public-marhala").value;$("public-marhala").innerHTML=opts;$("public-marhala").value=selectedMarhala;$("q-marhala").innerHTML='<option value="">নির্বাচন করুন</option>'+cache.marhala.map(x=>'<option>'+esc(x.marhala_name)+'</option>').join('');
 const settings=Object.fromEntries(cache.settings.map(x=>[x.key,x.value]));$("contact-info").textContent=settings.contact||settings.phone||"যোগাযোগের তথ্য শীঘ্রই যুক্ত করা হবে।";renderHomepageContent();
}
async function loadPublic(){
 const safeLoad=p=>p.catch(err=>{console.warn("QSS data load failed:",err);return []});
 const [b,m,q,s,ps,pboards,pclasses,library,notifications,homepage,stats,trends]=await Promise.all([
  safeLoad(api("books","GET","select=*&is_active=eq.true&order=book_name.asc")),
  safeLoad(api("marhala","GET","select=*&order=marhala_id.asc")),
  safeLoad(api("questions","GET","select=*&status=eq.answered&order=created_at.desc")),
  safeLoad(api("settings")),
  safeLoad(api("paper_subjects","GET","select=*&is_active=eq.true&order=board.asc,class_name.asc,subject_name.asc")),
  safeLoad(api("paper_boards","GET","select=*&order=sort_order.asc")),
  safeLoad(api("paper_classes","GET","select=*&order=sort_order.asc")),
  safeLoad(api("qss_library_resources","GET","select=*&is_active=eq.true&order=sort_order.asc")),
  memberSession?.user?.id?safeLoad(api("qss_notifications","GET","select=*&order=created_at.desc&limit=1000")):Promise.resolve([]),
  safeLoad(api("qss_homepage_content","GET","select=*&is_active=eq.true&order=content_type.asc,sort_order.asc")),
  fetch(SUPABASE_URL+"/rest/v1/rpc/qss_homepage_stats",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:"{}"}).then(async r=>{if(!r.ok)throw Error((await r.text()).slice(0,300)||r.statusText);return r.json()}).catch(e=>{console.warn("QSS homepage statistics failed:",e);return {}}),
  fetch(SUPABASE_URL+"/rest/v1/rpc/qss_homepage_trends",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:"{}"}).then(async r=>{if(!r.ok)throw Error((await r.text()).slice(0,250)||r.statusText);return r.json()}).catch(e=>{console.warn("QSS homepage trends failed:",e);return []})
 ]);
 cache.books=b;cache.marhala=m;cache.questions=q;cache.settings=s;cache.paper_subjects=ps;cache.paper_boards=pboards;cache.paper_classes=pclasses;cache.qss_library_resources=library;cache.qss_notifications=notifications;cache.qss_header_notifications=notifications.filter(n=>!n.is_read);cache.qss_homepage_content=homepage;cache.qss_homepage_stats=stats;cache.qss_homepage_trends=trends;
 renderHomepageContent();renderPracticeSubjects();renderAnswerSubmissionOptions();renderPublic();renderPublicLibrary();qssRenderHeaderNotifications();
 if(memberSession?.user?.id)await loadMemberPanelData(location.hash);
}
const qssMemberPanelLoads=new Map();
async function loadMemberPanelData(hash=location.hash){
 const uid=memberSession?.user?.id;if(!uid)return;
 const panel=String(hash||"").replace(/^#/,"")||"member-overview";
 const jobs={
  "member-overview":async()=>{const [submissions,orders,downloads]=await Promise.all([api("answer_submissions","GET","select=submission_id,status&user_id=eq."+uid),api("question_paper_orders","GET","select=order_id,status&user_id=eq."+uid),api("qss_download_logs","GET","select=download_id&user_id=eq."+uid)]);cache.qss_member_overview={submissions:submissions||[],orders:orders||[],downloads:downloads||[]};renderMemberOverviewStats()},
  "member-invoices":async()=>{cache.qss_invoices=await api("qss_invoices","GET","select=*&user_id=eq."+uid+"&status=eq.approved&order=approved_at.desc");renderMemberInvoices()},
  "answer-submission-area":async()=>{for(const table of ["paper_boards","paper_classes","paper_subjects","qss_past_papers","qss_paper_volumes"])for(const key of qssApiGetCache.keys())if(key.includes("|"+table+"|"))qssApiGetCache.delete(key);const [boards,classes,subjects,pastPapers,pastVolumes,submissions]=await Promise.all([api("paper_boards","GET","select=*&is_active=eq.true&order=sort_order.asc"),api("paper_classes","GET","select=*&is_active=eq.true&order=sort_order.asc"),api("paper_subjects","GET","select=*&is_active=eq.true&order=board.asc,class_name.asc,subject_name.asc"),api("qss_past_papers","GET","select=exam_year&is_published=eq.true"),api("qss_paper_volumes","GET","select=exam_year&is_published=eq.true"),api("answer_submissions","GET","select=*&user_id=eq."+uid+"&order=created_at.desc")]);cache.paper_boards=boards||[];cache.paper_classes=classes||[];cache.paper_subjects=subjects||[];cache.answer_submissions=submissions||[];qssPastPapers=(pastPapers||[]).map(x=>({exam_year:x.exam_year}));qssPastVolumes=(pastVolumes||[]).map(x=>({exam_year:x.exam_year}));renderAnswerSubmissionYears();renderAnswerSubmissionOptions();if(!cache.paper_boards.length)throw Error("বোর্ডের তালিকা পাওয়া যায়নি। সংযোগ/অনুমতি যাচাই করে আবার চেষ্টা করুন।");renderMyAnswerSubmissions()},
  "member-paper-order-area":async()=>{const [orders,history]=await Promise.all([api("question_paper_orders","GET","select=*&order=created_at.desc"),api("qss_order_status_history","GET","select=*&order=created_at.desc&limit=300")]);cache.question_paper_orders=orders;cache.qss_order_status_history=history;await renderMemberPaperOrders();renderMemberOrderTracking()},
  "member-demands":async()=>{const [boards,classes,subjects,demands,listings]=await Promise.all([api("paper_boards","GET","select=*&is_active=eq.true&order=sort_order.asc"),api("paper_classes","GET","select=*&is_active=eq.true&order=sort_order.asc"),api("paper_subjects","GET","select=*&is_active=eq.true&order=board.asc,class_name.asc,subject_name.asc"),api("qss_member_demands","GET","select=*&user_id=eq."+uid+"&order=created_at.desc"),api("answer_marketplace_listings","GET","select=listing_id,submission_id,price,status,answer_submissions(subject_name,exam_year,class_name,board_name,madrasa_gender)&status=eq.approved")]);cache.paper_boards=boards||[];cache.paper_classes=classes||[];cache.paper_subjects=subjects||[];cache.qss_member_demands=demands||[];cache.answer_marketplace_listings=listings||[];renderMemberDemandFormOptions();renderMemberDemands()},
  "answer-marketplace-area":async()=>{const [ml,prq,acc,earn]=await Promise.all([api("answer_marketplace_listings","GET","select=listing_id,submission_id,seller_id,price,status,created_at,answer_submissions(subject_name,exam_year,class_name,board_name,madrasa_gender,answer_type,submission_mode)&order=created_at.desc"),api("answer_purchase_requests","GET","select=*,answer_marketplace_listings(price,submission_id,answer_submissions(subject_name,exam_year,class_name))&buyer_id=eq."+uid+"&order=created_at.desc"),api("answer_purchase_access","GET","select=*,answer_submissions(subject_name,exam_year,class_name,submission_mode,pdf_path)&buyer_id=eq."+uid+"&order=granted_at.desc"),api("answer_seller_earnings","GET","select=*&seller_id=eq."+uid+"&order=created_at.desc")]);cache.answer_marketplace_listings=ml;cache.answer_purchase_requests=prq;cache.answer_purchase_access=acc;cache.answer_seller_earnings=earn;await renderAnswerMarketplace()},
  "member-past-papers":async()=>{await loadPastPapers()},
  "member-question-volumes":async()=>{await loadPastPapers()},
  "member-answer-volumes":async()=>{await loadPastPapers()},
  "my-questions":async()=>{const mine=await api("questions","GET","select=*&user_id=eq."+uid+"&order=created_at.desc");cache.questions=[...(cache.questions||[]).filter(q=>q.status==="answered"),...mine];renderMyQuestions()},
  "member-notifications":async()=>{cache.qss_notifications=await api("qss_notifications","GET","select=*&order=created_at.desc&limit=1000");cache.qss_header_notifications=cache.qss_notifications.filter(n=>!n.is_read);renderMemberNotifications();qssRenderHeaderNotifications()},
  "member-support":async()=>{cache.qss_support_tickets=await api("qss_support_tickets","GET","select=*&order=created_at.desc");renderMemberSupport()},
  "member-favorites":async()=>{cache.qss_favorites=await api("qss_favorites","GET","select=*&order=created_at.desc");renderMemberFavorites()},
  "member-downloads":async()=>{cache.qss_download_logs=await api("qss_download_logs","GET","select=*&order=created_at.desc&limit=100");renderMemberDownloadHistory()},
  "member-practice":async()=>{cache.qss_practice_attempts=await api("qss_practice_attempts","GET","select=*&order=created_at.desc&limit=50");renderPracticeHistory()}
 };
 const job=jobs[panel];if(!job)return;
 if(qssMemberPanelLoads.has(panel))return qssMemberPanelLoads.get(panel);
 const pending=job().catch(err=>{qssMemberPanelLoads.delete(panel);console.warn("QSS member feature load failed:",panel,err);const target=document.getElementById(panel);if(target){let note=target.querySelector("[data-qss-load-error]");if(!note){note=document.createElement("p");note.className="status";note.dataset.qssLoadError="";target.prepend(note)}note.textContent="তথ্য লোড হয়নি: "+err.message}});
 qssMemberPanelLoads.set(panel,pending);return pending;
}
function renderAdminPracticeQuestions(){const el=$("admin-practice-questions");if(!el)return;const rows=cache.qss_practice_questions||[];el.innerHTML=rows.length?rows.map(q=>'<article class="paper-order-admin"><b>'+esc(q.subject)+'</b><p>'+esc(q.question_text)+'</p><p>'+esc((q.options||[]).join(" • "))+'</p><p>সঠিক উত্তর: '+["A","B","C","D"][q.correct_option]+' • '+(q.is_active?"প্রকাশিত":"খসড়া")+'</p><div class="toolbar"><button class="btn btn-soft btn-small" data-practice-toggle="'+q.question_id+'" data-active="'+(!q.is_active)+'">'+(q.is_active?"খসড়া করুন":"প্রকাশ করুন")+'</button><button class="btn btn-danger btn-small" data-practice-delete="'+q.question_id+'">মুছুন</button></div></article>').join(""):'<div class="empty">প্রশ্ন ব্যাংকে এখনো কোনো প্রশ্ন নেই।</div>'}
function renderPracticeSubjects(){const el=$("practice-subject");if(!el)return;const old=el.value,subjects=[...new Set((cache.paper_subjects||[]).filter(x=>x.is_active).map(x=>x.subject_name))].sort();el.innerHTML='<option value="">বিষয় নির্বাচন করুন</option>'+subjects.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");if(subjects.includes(old))el.value=old}
function renderPracticeHistory(){const el=$("practice-history");if(!el)return;const rows=cache.qss_practice_attempts||[];el.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>তারিখ</th><th>বিষয়</th><th>সঠিক</th><th>স্কোর</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+new Date(x.created_at).toLocaleString("bn-BD")+'</td><td>'+esc(x.subject)+'</td><td>'+x.correct_answers+'/'+x.total_questions+'</td><td>'+Number(x.score).toLocaleString("bn-BD")+'%</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো অনুশীলন সম্পন্ন করেননি।</div>'}
let qssPracticeQuestions=[];
async function startQssPractice(){const subject=$("practice-subject").value;if(!subject){$("practice-result").textContent="প্রথমে বিষয় নির্বাচন করুন।";return}const b=$("practice-start");b.disabled=true;$("practice-result").textContent="প্রশ্ন তৈরি হচ্ছে...";try{const r=await fetch(SUPABASE_URL+"/rest/v1/rpc/qss_get_practice_questions",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({p_subject:subject,p_limit:10})});const data=await r.json();if(!r.ok)throw new Error(data.message||"প্রশ্ন লোড হয়নি");qssPracticeQuestions=data||[];if(!qssPracticeQuestions.length)throw new Error("এই বিষয়ে এখনো অনুশীলনী প্রশ্ন প্রকাশ করা হয়নি");$("practice-quiz").innerHTML=qssPracticeQuestions.map((q,i)=>'<article class="paper-order-admin"><b>প্রশ্ন '+(i+1)+'</b><p>'+esc(q.question_text)+'</p><div class="practice-options">'+q.options.map((opt,j)=>'<label><input type="radio" name="practice-'+q.question_id+'" value="'+j+'"> '+["A","B","C","D"][j]+'. '+esc(opt)+'</label>').join("")+'</div></article>').join("");$("practice-submit").hidden=false;$("practice-result").textContent="সব প্রশ্নের উত্তর নির্বাচন করে জমা দিন।"}catch(e){$("practice-quiz").innerHTML="";$("practice-submit").hidden=true;$("practice-result").textContent=e.message}finally{b.disabled=false}}
async function submitQssPractice(){const answers=[];for(const q of qssPracticeQuestions){const selected=document.querySelector('input[name="practice-'+q.question_id+'"]:checked');if(!selected){$("practice-result").textContent="সব প্রশ্নের উত্তর নির্বাচন করুন।";return}answers.push({question_id:q.question_id,selected_option:Number(selected.value)})}const b=$("practice-submit");b.disabled=true;try{const r=await fetch(SUPABASE_URL+"/rest/v1/rpc/qss_submit_practice_attempt",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({p_subject:$("practice-subject").value,p_answers:answers})});const data=await r.json();if(!r.ok)throw new Error(data.message||"ফলাফল তৈরি হয়নি");$("practice-result").innerHTML='<h3>আপনার ফলাফল: '+data.correct+'/'+data.total+' • '+Number(data.score).toLocaleString("bn-BD")+'%</h3>'+data.results.map((x,i)=>'<p>'+["✓","✗"][x.is_correct?0:1]+' প্রশ্ন '+(i+1)+' — সঠিক উত্তর: '+["A","B","C","D"][x.correct_option]+(x.explanation?'<br>'+esc(x.explanation):"")+'</p>').join("");$("practice-submit").hidden=true;qssPracticeQuestions=[];qssMemberPanelLoads.delete("member-practice");await loadMemberPanelData("#member-practice")}catch(e){$("practice-result").textContent=e.message}finally{b.disabled=false}}
function renderAdminAudit(){
 const el=$("admin-audit-log");if(!el)return;
 const rows=cache.qss_audit_logs||[],users=cache.users||[],admins=cache.qss_admin_accounts||[];
 const actionLabel={INSERT:"তৈরি",UPDATE:"পরিবর্তন",DELETE:"মুছে ফেলা"};
 const fieldLabel={status:"অবস্থা",payment_status:"পেমেন্ট অবস্থা",delivery_status:"ডেলিভারি অবস্থা",admin_note:"অ্যাডমিন মন্তব্য",permissions:"অনুমতি",is_active:"সক্রিয় অবস্থা",invoice_snapshot:"ইনভয়েস তথ্য",approved_by:"অনুমোদনকারী",approved_at:"অনুমোদনের সময়",total_amount:"মোট মূল্য",display_order_no:"অর্ডার নম্বর"};
 const body=rows.map(x=>{const u=users.find(a=>a.user_id===x.actor_id)||{},a=admins.find(v=>v.user_id===x.actor_id)||{};const actor=u.name||a.full_name||u.email||a.email||"অ্যাডমিন";const fields=(x.changed_fields||[]).map(k=>fieldLabel[k]||k).join(", ")||"—";return '<tr data-audit-search="'+esc([actor,x.actor_id,x.action,x.table_name,x.record_id,fields].join(" "))+'"><td>'+new Date(x.created_at).toLocaleString("bn-BD")+'</td><td><b>'+esc(actor)+'</b><small>'+esc(u.member_code||u.code||"")+'</small></td><td>'+esc(actionLabel[x.action]||x.action)+'</td><td>'+esc(x.table_name)+'</td><td>'+esc(x.record_id||"—")+'</td><td>'+esc(fields)+'</td></tr>'}).join("");
 el.innerHTML='<div class="toolbar"><input id="audit-search" placeholder="অ্যাডমিন, কার্যক্রম, টেবিল বা রেকর্ড দিয়ে খুঁজুন"><span class="status">মোট রেকর্ড: '+rows.length+'</span></div>'+(rows.length?'<div class="table-wrap"><table><thead><tr><th>সময়</th><th>অ্যাকাউন্ট</th><th>কার্যক্রম</th><th>টেবিল</th><th>রেকর্ড</th><th>পরিবর্তিত ফিল্ড</th></tr></thead><tbody>'+body+'</tbody></table></div>':'<div class="empty">এখনো কোনো অ্যাডমিন কার্যক্রম রেকর্ড হয়নি।</div>');
}
function renderAdminSupport(){const el=$("admin-support-tickets");if(!el)return;const rows=cache.qss_support_tickets||[];el.innerHTML=rows.length?rows.map(t=>'<article class="paper-order-admin"><b>'+esc(t.subject)+'</b><p>'+esc(t.message)+'</p><small>সদস্য কোড: '+esc(qssMemberCode(t.user_id))+' • '+new Date(t.created_at).toLocaleString("bn-BD")+'</small><div class="field"><label>অ্যাডমিনের উত্তর</label><textarea data-ticket-reply="'+t.ticket_id+'">'+esc(t.admin_reply||"")+'</textarea></div><div class="toolbar"><select data-ticket-status="'+t.ticket_id+'"><option value="open" '+(t.status==="open"?"selected":"")+'>খোলা</option><option value="in_progress" '+(t.status==="in_progress"?"selected":"")+'>কাজ চলছে</option><option value="waiting_member" '+(t.status==="waiting_member"?"selected":"")+'>সদস্যের উত্তরের অপেক্ষা</option><option value="resolved" '+(t.status==="resolved"?"selected":"")+'>সমাধান</option><option value="closed" '+(t.status==="closed"?"selected":"")+'>বন্ধ</option></select><button class="btn btn-primary btn-small" data-ticket-save="'+t.ticket_id+'">উত্তর ও অবস্থা সংরক্ষণ</button></div></article>').join(""):'<div class="empty">কোনো সহায়তা টিকিট নেই।</div>'}
function renderAdminLibrary(){const el=$("admin-library-resources");if(!el)return;const rows=cache.qss_library_resources||[];el.innerHTML=rows.length?rows.map(x=>'<article class="paper-order-admin"><b>'+esc(x.title)+'</b><p>'+esc(x.author||"")+' • '+esc(x.resource_type)+' • '+(x.is_active?"প্রকাশিত":"খসড়া")+'</p><p>'+esc(x.description||"")+'</p><div class="toolbar"><button class="btn btn-soft btn-small" data-library-toggle="'+x.resource_id+'" data-active="'+(!x.is_active)+'">'+(x.is_active?"খসড়া করুন":"প্রকাশ করুন")+'</button><button class="btn btn-danger btn-small" data-library-delete="'+x.resource_id+'">মুছুন</button></div></article>').join(""):'<div class="empty">এখনো কোনো রিসোর্স যোগ করা হয়নি।</div>'}
let qssAdminMemberActivityRows=[];
function renderAdminMemberActivity(){
 const host=$("admin-member-activity");if(!host)return;host.hidden=!isSuperAdmin();if(!isSuperAdmin())return;
 if(!host.dataset.bound){host.dataset.bound="1";["member-activity-search","member-activity-from","member-activity-to"].forEach(id=>{const input=$(id);if(input)input.addEventListener("input",renderAdminMemberActivity)});}
 const users=cache.users||[],subs=cache.answer_submissions||[],paperOrders=cache.question_paper_orders||[],orders=cache.orders||[],downloads=cache.qss_download_logs||[];
 const dateFrom=$("member-activity-from")?.value||"",dateTo=$("member-activity-to")?.value||"",query=($("member-activity-search")?.value||"").trim().toLowerCase();
 const inRange=value=>{if(!dateFrom&&!dateTo)return true;const d=new Date(value||0);if(!Number.isFinite(d.getTime()))return false;const day=d.toISOString().slice(0,10);return (!dateFrom||day>=dateFrom)&&(!dateTo||day<=dateTo)};
 const byId=new Map(users.map(u=>[u.user_id,u]));
 const map=new Map(users.map(u=>[u.user_id,{user:u,submissions:0,approved:0,pending:0,rejected:0,paperOrders:0,orders:0,downloads:0,lastActivity:null}]));
 const touch=(id,date)=>{if(!id)return;let row=map.get(id);if(!row){row={user:byId.get(id)||{user_id:id},submissions:0,approved:0,pending:0,rejected:0,paperOrders:0,orders:0,downloads:0,lastActivity:null};map.set(id,row)}if(date&&(!row.lastActivity||new Date(date)>new Date(row.lastActivity)))row.lastActivity=date;return row};
 subs.filter(x=>inRange(x.created_at)).forEach(x=>{const r=touch(x.user_id,x.created_at);if(!r)return;r.submissions++;const st=String(x.status||"").toLowerCase();if(st==="approved")r.approved++;else if(st==="rejected")r.rejected++;else r.pending++});
 paperOrders.filter(x=>inRange(x.created_at)).forEach(x=>{const r=touch(x.user_id,x.created_at);if(r)r.paperOrders++});
 orders.filter(x=>inRange(x.order_date||x.created_at)).forEach(x=>{const r=touch(x.user_id,x.order_date||x.created_at);if(r)r.orders++});
 downloads.filter(x=>inRange(x.created_at)).forEach(x=>{const r=touch(x.user_id,x.created_at);if(r)r.downloads++});
 const all=[...map.values()].map(r=>({...r,total:r.submissions+r.paperOrders+r.orders+r.downloads,name:r.user.name||r.user.full_name||r.user.email||"নাম পাওয়া যায়নি",code:r.user.member_code||r.user.code||"",mobile:r.user.mobile||""}));
 const rows=all.filter(r=>!query||[r.name,r.code,r.mobile,r.user.email,r.user.user_id].some(v=>String(v||"").toLowerCase().includes(query))).sort((a,b)=>b.total-a.total||b.submissions-a.submissions||a.name.localeCompare(b.name,"bn"));
 qssAdminMemberActivityRows=rows;
 const sum=key=>all.reduce((n,r)=>n+r[key],0);
 const totals=$("admin-member-activity-totals");
 if(totals)totals.innerHTML=[["সদস্য",users.length],["উত্তরপত্র",sum("submissions")],["অনুমোদিত",sum("approved")],["অপেক্ষমাণ",sum("pending")],["প্রত্যাখ্যাত",sum("rejected")],["প্রশ্নপত্র অর্ডার",sum("paperOrders")],["বই অর্ডার",sum("orders")],["ডাউনলোড (সাম্প্রতিক লগ)",sum("downloads")]].map(x=>'<div class="stat"><div class="num">'+Number(x[1]).toLocaleString("bn-BD")+'</div><div class="label">'+x[0]+'</div></div>').join("");
 const table=$("admin-member-activity-table");
 if(table)table.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>সদস্য</th><th>সদস্য কোড</th><th>মোবাইল</th><th>উত্তরপত্র</th><th>অনুমোদিত</th><th>অপেক্ষমাণ</th><th>প্রত্যাখ্যাত</th><th>প্রশ্নপত্র অর্ডার</th><th>বই অর্ডার</th><th>ডাউনলোড*</th><th>সর্বশেষ কার্যক্রম</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b>'+esc(r.name)+'</b><small>'+esc(r.user.email||"")+'</small></td><td>'+esc(r.code||"—")+'</td><td>'+esc(r.mobile||"—")+'</td><td>'+r.submissions.toLocaleString("bn-BD")+'</td><td>'+r.approved.toLocaleString("bn-BD")+'</td><td>'+r.pending.toLocaleString("bn-BD")+'</td><td>'+r.rejected.toLocaleString("bn-BD")+'</td><td>'+r.paperOrders.toLocaleString("bn-BD")+'</td><td>'+r.orders.toLocaleString("bn-BD")+'</td><td>'+r.downloads.toLocaleString("bn-BD")+'</td><td>'+(r.lastActivity?new Date(r.lastActivity).toLocaleString("bn-BD"):"—")+'</td></tr>').join("")+'</tbody></table></div><p class="sub">* ডাউনলোড সংখ্যা বর্তমানে অ্যাডমিন ড্যাশবোর্ডে লোড হওয়া সাম্প্রতিক ১০০টি ডাউনলোড লগের ভিত্তিতে। তারিখ ফিল্টার নির্বাচিত সময়ের মধ্যে গণনা করে।</p>':'<div class="empty">এই অনুসন্ধান বা সময়সীমায় কোনো সদস্যের কার্যক্রম পাওয়া যায়নি।</div>';
 const csv=$("member-activity-csv");if(csv)csv.onclick=()=>qssExportCsv("qss-member-activity.csv",qssAdminMemberActivityRows.map(r=>({name:r.name,member_code:r.code,mobile:r.mobile,submissions:r.submissions,approved:r.approved,pending:r.pending,rejected:r.rejected,paper_orders:r.paperOrders,book_orders:r.orders,recent_downloads:r.downloads,last_activity:r.lastActivity||""})),["name","member_code","mobile","submissions","approved","pending","rejected","paper_orders","book_orders","recent_downloads","last_activity"]);
}
async function renderAdminReports(){
 const el=$("admin-report-summary");if(!el||!hasAdminPermission("reports"))return;
 renderAdminMemberActivity();
 try{
  const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/qss_admin_reports",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:"{}"});
  if(!response.ok)throw new Error((await response.text()).slice(0,200));
  const data=await response.json();
  const stats=[["সদস্য",data.members],["অপেক্ষমাণ আবেদন",data.pending_members],["উত্তরপত্র জমা",data.answer_submissions],["অর্ডার",data.orders],["অনুমোদিত পেমেন্ট",data.approved_payments],["ডাউনলোড",data.downloads],["সহায়তা টিকিট",data.support_tickets],["অনুশীলন পরীক্ষা",data.practice_attempts],["মোট আদায়কৃত","৳"+Number(data.paid_revenue||0).toLocaleString("bn-BD")]];
  el.innerHTML=stats.map(x=>'<div class="stat"><div class="num">'+(typeof x[1]==="number"?x[1].toLocaleString("bn-BD"):x[1])+'</div><div class="label">'+x[0]+'</div></div>').join("");
  const monthly=$("admin-monthly-revenue");
  if(monthly){const rows=data.monthly_revenue||[];monthly.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>মাস</th><th>অর্ডার</th><th>আয়</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.month)+'</td><td>'+Number(x.orders).toLocaleString("bn-BD")+'</td><td>৳'+Number(x.revenue).toLocaleString("bn-BD")+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">এখনো মাসিক অর্ডারের তথ্য নেই।</div>'}
  const dl=$("admin-download-logs");if(dl){const rows=cache.qss_download_logs||[];dl.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>সময়</th><th>সদস্য</th><th>ধরন</th><th>রিসোর্স</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+new Date(x.created_at).toLocaleString("bn-BD")+'</td><td>'+esc(x.user_id)+'</td><td>'+esc(x.resource_type)+'</td><td>'+esc(x.resource_label||x.resource_id)+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">ডাউনলোডের রেকর্ড নেই।</div>'}
 }catch(err){el.innerHTML='<div class="empty">রিপোর্ট লোড হয়নি: '+esc(err.message)+'</div>'}
}
function renderMemberNotifications(){const el=$("member-notification-list");if(!el)return;const rows=cache.qss_notifications||[];el.innerHTML=rows.length?rows.map(n=>'<article class="paper-order-admin"><b>'+esc(n.title)+'</b><p>'+esc(n.message)+'</p><small>'+new Date(n.created_at).toLocaleString("bn-BD")+'</small> '+(n.is_read?"<span class='badge'>পঠিত</span>":'<button class="btn btn-soft btn-small" data-notification-read="'+n.notification_id+'">পঠিত হিসেবে চিহ্নিত</button>')+'</article>').join(""):'<div class="empty">এখনো কোনো নোটিফিকেশন নেই।</div>'}
function qssNotificationTarget(n){
 const admin=!!adminSession,table=String(n.related_table||"");
 const memberTargets={users:"#member-overview",questions:"#my-questions",answer_submissions:"#answer-submission-area",answer_marketplace_listings:"#answer-marketplace-area",answer_purchase_requests:"#answer-marketplace-area",answer_purchase_access:"#answer-marketplace-area",qss_member_demands:"#member-demands",question_paper_orders:"#member-past-papers",qss_support_tickets:"#member-support",qss_library_resources:"#digital-library",qss_practice_attempts:"#member-practice",qss_invoices:"#member-invoices"};
 const adminTargets={users:"#manage-users",questions:"#manage-questions",answer_submissions:"#manage-answer-submissions",answer_marketplace_listings:"#manage-answer-sales",answer_purchase_requests:"#manage-answer-sales",answer_seller_earnings:"#manage-answer-sales",qss_member_demands:"#manage-member-demands",question_paper_orders:"#manage-paper-orders",qss_support_tickets:"#manage-support",qss_library_resources:"#manage-library",qss_practice_questions:"#manage-practice",qss_audit_logs:"#manage-audit",paper_boards:"#manage-paper-boards",paper_classes:"#manage-paper-classes",paper_subjects:"#manage-paper-subjects",orders:"#manage-orders",payments:"#manage-payments",qss_invoices:"#manage-invoices"};
 return (admin?adminTargets:memberTargets)[table]||(admin?"#manage-notifications":"#member-notifications");
}
function qssRenderHeaderNotifications(){
 const hosts=document.querySelectorAll(".qss-dashboard-head-actions");
 const unread=(cache.qss_header_notifications||(cache.qss_notifications||[]).filter(n=>!n.is_read)).slice().sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
 hosts.forEach(host=>{
  const btn=host.querySelector("[data-qss-notification-toggle]"),list=host.querySelector("[data-qss-header-notification-list]"),count=host.querySelector("[data-qss-header-notification-count]");
  if(!btn||!list||!count)return;
  count.textContent=unread.length>99?"99+":String(unread.length);count.hidden=!unread.length;
  btn.setAttribute("aria-label",unread.length+"টি অপঠিত নোটিফিকেশন");
  list.innerHTML=unread.length?unread.slice(0,50).map(n=>'<button type="button" class="qss-header-notification-item '+(n.is_read?"is-read":"is-unread")+'" data-qss-header-notification="'+esc(n.notification_id)+'" data-target="'+esc(qssNotificationTarget(n))+'"><span class="qss-header-notification-title">'+esc(n.title||"নতুন নোটিফিকেশন")+'</span><span class="qss-header-notification-message">'+esc(n.message||"")+'</span><small>'+new Date(n.created_at).toLocaleString("bn-BD")+'</small></button>').join(""):'<div class="qss-header-notification-empty">এখনো কোনো নোটিফিকেশন নেই।</div>';
 });
}
function renderMemberInvoices(){const el=$("member-invoice-list");if(!el)return;const rows=cache.qss_invoices||[];el.innerHTML=rows.length?'<div class="qss-invoice-wrap"><table class="qss-invoice-table"><thead><tr><th>ইনভয়েস নম্বর</th><th>অর্ডারের ধরন</th><th>বিবরণ</th><th>মোট</th><th>অনুমোদনের তারিখ</th><th>কপি</th></tr></thead><tbody>'+rows.map(x=>'<tr><td data-label="ইনভয়েস নম্বর"><b>'+esc(x.invoice_no)+'</b></td><td data-label="অর্ডারের ধরন">'+esc(x.invoice_snapshot?.order?.type_label||x.source_type)+'</td><td data-label="বিবরণ">'+esc((x.invoice_snapshot?.items||[]).map(i=>i.description).join(", "))+'</td><td data-label="মোট">৳'+Number(x.total_amount||0).toLocaleString("bn-BD")+'</td><td data-label="অনুমোদনের তারিখ">'+new Date(x.approved_at||x.created_at).toLocaleString("bn-BD")+'</td><td data-label="কপি"><div class="qss-invoice-mobile-actions"><button type="button" class="btn btn-soft btn-small" data-invoice-preview="'+esc(x.invoice_id)+'">প্রিভিউ</button><button type="button" class="btn btn-primary btn-small" data-invoice-print="'+esc(x.invoice_id)+'">প্রিন্ট</button></div></td></tr>').join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো ইনভয়েস অনুমোদিত হয়নি।</div>'}
function qssOrderStatusLabel(value){const labels={pending:"অপেক্ষমাণ",approved:"অনুমোদিত",rejected:"বাতিল",paid:"পরিশোধিত",unpaid:"অপরিশোধিত",processing:"প্রক্রিয়াধীন",shipped:"পাঠানো হয়েছে",delivered:"ডেলিভারি সম্পন্ন",completed:"সম্পন্ন",cancelled:"বাতিল",canceled:"বাতিল",failed:"ব্যর্থ",submitted:"জমা হয়েছে"};return labels[String(value||"").toLowerCase()]||String(value||"—")}
function renderMemberOrderTracking(){
 const el=$("member-order-tracking-list");if(!el)return;
 const rows=cache.qss_order_status_history||[];
 const stageLabel={payment_status:"পেমেন্ট",delivery_status:"ডেলিভারি",order_status:"অর্ডার",invoice_status:"ইনভয়েস"};
 const sourceLabel={orders:"সাধারণ অর্ডার",question_paper_orders:"প্রশ্নপত্র অর্ডার",answer_purchase_requests:"উত্তরপত্র ক্রয়",qss_paper_purchases:"বিগত বছরের প্রশ্ন",qss_volume_purchases:"ভলিউম ক্রয়"};
 el.innerHTML=rows.length?'<div class="qss-invoice-wrap"><table class="qss-invoice-table"><thead><tr><th>অর্ডার নম্বর</th><th>ধরন</th><th>ধাপ</th><th>অবস্থা / আপডেট</th><th>সময়</th></tr></thead><tbody>'+rows.map(x=>'<tr><td><b>'+esc(x.display_order_no||x.source_id)+'</b></td><td>'+esc(sourceLabel[x.source_type]||x.source_type)+'</td><td>'+esc(stageLabel[x.stage]||x.stage)+'</td><td>'+esc(x.status)+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</td><td>'+new Date(x.created_at).toLocaleString("bn-BD")+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো অর্ডার বা ইনভয়েস আপডেট নেই। অর্ডারের অবস্থা পরিবর্তিত হলে এখানে দেখা যাবে।</div>';
}
function renderMemberSupport(){const el=$("member-support-list");if(!el)return;const rows=cache.qss_support_tickets||[];el.innerHTML=rows.length?rows.map(t=>'<article class="paper-order-admin"><b>'+esc(t.subject)+'</b><p>'+esc(t.message)+'</p><p>অবস্থা: '+esc(t.status)+'</p>'+(t.admin_reply?'<p><b>QSS উত্তর:</b> '+esc(t.admin_reply)+'</p>':'')+'</article>').join(""):'<div class="empty">আপনার কোনো সহায়তা অনুরোধ নেই।</div>'}
function renderMemberFavorites(){const el=$("member-favorites-list");if(!el)return;const rows=cache.qss_favorites||[];el.innerHTML=rows.length?rows.map(x=>{const item=x.resource_type==="book"?(cache.books||[]).find(b=>b.book_id===x.resource_id):x.resource_type==="library"?(cache.qss_library_resources||[]).find(r=>r.resource_id===x.resource_id):null;return '<article class="paper-order-admin"><b>'+esc(item?.book_name||item?.title||x.resource_type+" • "+x.resource_id)+'</b><button class="btn btn-danger btn-small" data-favorite-remove="'+x.favorite_id+'">সরান</button></article>'}).join(""):'<div class="empty">এখনো কোনো রিসোর্স সংরক্ষণ করেননি।</div>'}
function renderMemberDownloadHistory(){const el=$("member-download-history");if(!el)return;const rows=cache.qss_download_logs||[];el.innerHTML=rows.length?'<div class="qss-volume-table-wrap"><table class="qss-volume-table"><thead><tr><th>সময়</th><th>ধরন</th><th>রিসোর্স</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+new Date(x.created_at).toLocaleString("bn-BD")+'</td><td>'+esc(x.resource_type)+'</td><td>'+esc(x.resource_label||x.resource_id)+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো ডাউনলোড রেকর্ড নেই।</div>';qssEnhanceTables(el)}
function renderPublicLibrary(){const el=$("public-library-resources");if(!el)return;const term=($("library-search")?.value||"").trim().toLowerCase();const rows=(cache.qss_library_resources||[]).filter(x=>!term||[x.title,x.author,x.category,x.description].some(v=>String(v||"").toLowerCase().includes(term)));el.innerHTML=rows.length?rows.map(x=>'<article class="paper-order-card"><h3>'+esc(x.title)+'</h3><p>'+esc(x.author||"")+' • '+esc(x.category||"")+'</p><p>'+esc(x.description||"")+'</p>'+(x.external_url||x.storage_path?'<a class="btn btn-soft btn-small" data-qss-download data-type="library" data-id="'+esc(x.resource_id)+'" data-label="'+esc(x.title)+'" href="'+esc(x.external_url||SUPABASE_URL+"/storage/v1/object/public/qss-library/"+x.storage_path.split("/").map(encodeURIComponent).join("/"))+'" target="_blank" rel="noopener">রিসোর্স খুলুন / ডাউনলোড</a>':'')+(memberSession?' <button type="button" class="btn btn-soft btn-small" data-favorite-add data-type="library" data-id="'+esc(x.resource_id)+'" data-label="'+esc(x.title)+'">☆ সংরক্ষণ</button>':'')+'</article>').join(""):'<div class="empty">'+(term?'আপনার অনুসন্ধানে কোনো রিসোর্স পাওয়া যায়নি।':'শিগগিরই ডিজিটাল লাইব্রেরির রিসোর্স প্রকাশ করা হবে।')+'</div>'}
function renderPermissionChecks(container,selected={}){container.innerHTML='<div class="permission-bulk-actions"><button type="button" class="btn btn-soft btn-small" data-permissions-select="all">সব নির্বাচন</button><button type="button" class="btn btn-soft btn-small" data-permissions-select="none">সব বাতিল</button></div>'+ADMIN_PERMISSIONS.map(([key,label])=>'<label><input type="checkbox" data-admin-permission="'+key+'" '+(selected[key]===true?'checked':'')+'> '+esc(label)+'</label>').join("")}
function readPermissionChecks(container){return Object.fromEntries(ADMIN_PERMISSIONS.map(([key])=>[key,!!container.querySelector('[data-admin-permission="'+key+'"]')?.checked]))}
async function adminManagementRequest(payload){
 const r=await fetch(SUPABASE_URL+"/functions/v1/qss-admin-management",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token,"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const data=await r.json().catch(()=>({error:"সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি"}));if(!r.ok||data.error)throw new Error(data.error||"অনুরোধ সম্পন্ন হয়নি");return data;
}
function renderEligibleMembers(){
 const box=$("eligible-members-list");if(!box)return;const q=qssNormalizeSearch($("eligible-member-search")?.value||"");
 const rows=(cache.qss_eligible_members||[]).filter(m=>!q||qssNormalizeSearch([m.name,m.member_code,m.code,m.mobile,m.email,m.marhala].join(" ")).includes(q));
 box.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>সদস্যের নাম</th><th>সদস্য কোড</th><th>মোবাইল</th><th>ইমেইল</th><th>মারহালা</th><th>অ্যাকশন</th></tr></thead><tbody>'+rows.map(m=>'<tr><td>'+esc(m.name||"—")+'</td><td>'+esc(m.member_code||m.code||"—")+'</td><td>'+esc(m.mobile||"—")+'</td><td>'+esc(m.email||"—")+'</td><td>'+esc(m.marhala||"—")+'</td><td><button type="button" class="btn btn-soft btn-small" data-select-admin-member="'+esc(m.user_id)+'">নির্বাচন</button></td></tr>').join("")+'</tbody></table></div>':'<div class="empty">কোনো অনুমোদিত ও সক্রিয় সদস্য পাওয়া যায়নি।</div>';
}
async function loadEligibleMembers(){
 const box=$("eligible-members-list");if(box)box.innerHTML='<div class="empty">সদস্য তালিকা লোড হচ্ছে...</div>';
 try{const {members=[]}=await adminManagementRequest({action:"eligible_members"});cache.qss_eligible_members=members;renderEligibleMembers()}
 catch(e){if(box)box.innerHTML='<div class="empty">সদস্য তালিকা লোড হয়নি: '+esc(e.message)+'</div>'}
}
async function loadAdminAccounts(){
 if(!isSuperAdmin())return;
 const box=$("admin-accounts-list");if(!box)return;box.innerHTML='<div class="empty">অ্যাডমিন তালিকা লোড হচ্ছে...</div>';
 try{
  const {admins=[]}=await adminManagementRequest({action:"list"});cache.qss_admin_accounts=admins;renderAdminAudit();
  box.innerHTML=admins.length?'<div class="table-wrap"><table class="qss-admin-accounts-table"><thead><tr><th>অ্যাডমিনের নাম</th><th>ইমেইল</th><th>অবস্থা</th><th>অনুমোদিত ফিচার</th><th>পারমিশন ও তথ্য সম্পাদনা</th><th>অ্যাকশন</th></tr></thead><tbody>'+admins.map(a=>{
   const granted=ADMIN_PERMISSIONS.filter(([k])=>a.permissions?.[k]===true).map(([,v])=>v).join(", ")||"কোনোটি নয়";
   return '<tr data-admin-card="'+esc(a.user_id)+'"><td><b>'+esc(a.full_name||"নাম নেই")+'</b></td><td>'+esc(a.email||"—")+'</td><td><span class="badge '+(a.is_active?"ok":"off")+'">'+(a.is_active?"সক্রিয়":"স্থগিত")+'</span></td><td class="qss-admin-granted">'+esc(granted)+'</td><td><details><summary>সম্পাদনা খুলুন</summary><div class="admin-permission-grid" data-edit-permissions></div><div class="field"><label>নাম</label><input data-edit-name value="'+esc(a.full_name||"")+'"></div><button type="button" class="btn btn-primary btn-small" data-admin-save="'+esc(a.user_id)+'">পরিবর্তন সংরক্ষণ</button></details></td><td class="qss-admin-row-actions">'+(a.is_active?'<button type="button" class="btn btn-danger btn-small" data-admin-deactivate="'+esc(a.user_id)+'">স্থগিত</button>':'<button type="button" class="btn btn-soft btn-small" data-admin-activate="'+esc(a.user_id)+'">সক্রিয়</button>')+' <button type="button" class="btn btn-danger btn-small" data-admin-delete="'+esc(a.user_id)+'">ডিলিট</button></td></tr>';
  }).join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো সাধারণ অ্যাডমিন নিয়োগ করা হয়নি।</div>';
  admins.forEach(a=>{const card=box.querySelector('[data-admin-card="'+a.user_id+'"]');if(card)renderPermissionChecks(card.querySelector("[data-edit-permissions]"),a.permissions||{})});
 }catch(e){box.innerHTML='<div class="empty">অ্যাডমিন তালিকা লোড হয়নি: '+esc(e.message)+'</div>'}
}

async function loadAdmin(){
 const adminLoadErrors=[];
 const adminGet=(...args)=>api(...args).catch(error=>{adminLoadErrors.push({resource:args[0],message:error.message||String(error)});console.warn("QSS admin module data failed:",args[0],error);return [];});
 const [b,m,c,q,u,o,p,pr,s,ps,po,as,ml,prq,earn,pboards,pclasses,audit,support,library,downloads,practiceQuestions,notifications,demands]=await Promise.all([adminGet("books"),adminGet("marhala"),adminGet("categories"),adminGet("questions","GET","order=created_at.desc"),adminGet("users"),adminGet("orders","GET","order=order_date.desc"),adminGet("payments","GET","order=date.desc"),adminGet("promo_codes"),adminGet("settings"),adminGet("paper_subjects","GET","order=board.asc,class_name.asc,subject_name.asc"),adminGet("question_paper_orders","GET","select=*&order=created_at.desc"),adminGet("answer_submissions","GET","select=*&order=created_at.desc"),adminGet("answer_marketplace_listings","GET","select=*,answer_submissions(subject_name,exam_year,class_name,board_name,answer_type)&order=created_at.desc"),adminGet("answer_purchase_requests","GET","select=*,answer_marketplace_listings(price,submission_id,answer_submissions(subject_name,exam_year,class_name))&order=created_at.desc"),adminGet("answer_seller_earnings","GET","select=*&order=created_at.desc"),adminGet("paper_boards","GET","select=*&order=sort_order.asc"),adminGet("paper_classes","GET","select=*&order=sort_order.asc"),adminGet("qss_audit_logs","GET","select=*&order=created_at.desc&limit=100"),adminGet("qss_support_tickets","GET","select=*&order=created_at.desc"),adminGet("qss_library_resources","GET","select=*&order=sort_order.asc"),adminGet("qss_download_logs","GET","select=*&order=created_at.desc&limit=100"),adminGet("qss_practice_questions","GET","select=*&order=created_at.desc"),adminGet("qss_notifications","GET","select=*&user_id=eq."+encodeURIComponent(adminSession.user.id)+"&order=created_at.desc&limit=1000").catch(()=>[]),adminGet("qss_member_demands","GET","select=*,answer_marketplace_listings(listing_id,status,price,answer_submissions(subject_name,exam_year,class_name))&order=created_at.desc")]);
 Object.assign(cache,{books:b,marhala:m,categories:c,questions:q,users:u,orders:o,payments:p,promo_codes:pr,settings:s,paper_subjects:ps,question_paper_orders:po,answer_submissions:as,answer_marketplace_listings:ml,answer_purchase_requests:prq,answer_seller_earnings:earn,paper_boards:pboards,paper_classes:pclasses,qss_audit_logs:audit,qss_support_tickets:support,qss_library_resources:library,qss_download_logs:downloads,qss_practice_questions:practiceQuestions,qss_notifications:notifications,qss_header_notifications:notifications.filter(n=>!n.is_read),qss_member_demands:demands});qssRenderHeaderNotifications();
 qssPastUploadClasses=(pclasses||[]).filter(x=>x.is_active!==false);qssPastUploadSubjects=(ps||[]).filter(x=>x.is_active!==false);populateAdminVolumeFormOptions();
 const paperOrderRows=po||[];
const paperOrderPending=paperOrderRows.filter(x=>String(x.status||"").toLowerCase()==="pending").length;
const paperOrderApproved=paperOrderRows.filter(x=>String(x.status||"").toLowerCase()==="approved").length;
const paperOrderRejected=paperOrderRows.filter(x=>String(x.status||"").toLowerCase()==="rejected").length;
$("stats").innerHTML=[["মোট সদস্য",u.length],["অপেক্ষমাণ আবেদন",u.filter(x=>String(x.status||"").toLowerCase()==="pending").length],["উত্তরপত্র জমা",as.length],["মোট বই",b.length],["মোট অর্ডার",o.length],["মোট আয়","৳"+o.filter(x=>x.payment_status==="Paid").reduce((n,x)=>n+Number(x.final_amount||0),0).toLocaleString("bn-BD")]].map(x=>'<div class="stat"><div class="num">'+x[1]+'</div><div class="label">'+x[0]+'</div></div>').join('')+
 '<a class="stat qss-paper-summary-card" href="#manage-paper-orders" aria-label="প্রশ্নপত্র জমার বিস্তারিত দেখুন"><div class="qss-paper-summary-top"><span class="qss-paper-summary-icon">📄</span><span class="qss-paper-summary-link">বিস্তারিত দেখুন ↗</span></div><div class="num">'+paperOrderRows.length.toLocaleString("bn-BD")+'</div><div class="label">প্রশ্নপত্র জমা</div><div class="qss-paper-summary-breakdown"><span>যাচাইাধীন <b>'+paperOrderPending.toLocaleString("bn-BD")+'</b></span><span>অনুমোদিত <b>'+paperOrderApproved.toLocaleString("bn-BD")+'</b></span><span>বাতিল <b>'+paperOrderRejected.toLocaleString("bn-BD")+'</b></span></div></a>';
 cache.qss_homepage_content=await adminGet("qss_homepage_content","GET","select=*&order=content_type.asc,sort_order.asc");try{cache.qss_answer_volumes=await adminGet("qss_paper_volumes","GET","select=*&volume_type=eq.answer&subject_name=not.is.null&order=created_at.desc")}catch(e){cache.qss_answer_volumes=[]}renderAdminHomepageContent();renderHomepageContent();renderTables();renderPublic();renderAdminPaperOrders();renderAdminAnswerSubmissions();renderAdminAnswerSales();renderAdminMemberDemands();loadPaperPaymentFields();renderAdminAudit();renderAdminSupport();renderAdminLibrary();renderAdminPracticeQuestions();if(location.hash==="#manage-reports")await renderAdminReports();if(isSuperAdmin()&&location.hash==="#manage-admins"){await loadEligibleMembers();await loadAdminAccounts();}if(["#manage-past-papers","#manage-question-volumes","#manage-answer-volumes"].includes(location.hash))await loadAdminPastPapers();if(location.hash==="#manage-invoices")await loadAdminInvoices();showNotice((adminLoadErrors.length?"সতর্কতা: "+adminLoadErrors.length+"টি ডেটা উৎস লোড হয়নি ("+[...new Set(adminLoadErrors.map(x=>x.resource))].join(", ")+") • ":"সর্বশেষ ডেটা সিঙ্ক হয়েছে • ")+new Date().toLocaleTimeString("bn-BD"));
}
function memberAvatarUrl(path){return path?SUPABASE_URL+"/storage/v1/object/public/member-avatars/"+path.split("/").map(encodeURIComponent).join("/"):"/favicon.svg"}
function renderMemberOverviewStats(){
 const data=cache.qss_member_overview||{},subs=data.submissions||[],orders=data.orders||[],downloads=data.downloads||[];
 const counts={total:subs.length,approved:subs.filter(x=>String(x.status||"").toLowerCase()==="approved").length,pending:subs.filter(x=>["pending","draft"].includes(String(x.status||"").toLowerCase())).length};
 const values={"member-overview-answer-total":counts.total,"member-overview-answer-approved":counts.approved,"member-overview-answer-pending":counts.pending,"member-overview-order-total":orders.length,"member-overview-download-total":downloads.length};
 for(const [id,value] of Object.entries(values)){const el=$(id);if(el)el.textContent=Number(value).toLocaleString("bn-BD")}
}
function renderMemberSummary(){
 const profile=memberSession?.qssProfile||{},avatar=memberAvatarUrl(profile.avatar_path);
 if($("paper-member-code"))$("paper-member-code").value=profile.code||"";
 $("member-welcome").textContent="স্বাগতম, "+(profile.name||memberSession?.user?.user_metadata?.full_name||memberSession?.user?.email||"সদস্য");
 $("member-summary").innerHTML='<div class="member-profile-card"><img class="member-avatar" id="member-avatar" src="'+esc(avatar)+'" alt="সদস্য প্রোফাইল ছবি" onerror="this.onerror=null;this.src=\'/favicon.svg\'"><div class="member-profile-actions"><label class="btn btn-soft btn-small" for="member-avatar-file">📷 আপলোড</label><input id="member-avatar-file" type="file" accept="image/jpeg,image/png,image/webp" hidden></div></div><div class="member-profile-meta"><strong class="member-profile-name">'+esc(profile.name||memberSession?.user?.user_metadata?.full_name||"সদস্য")+'</strong><span class="member-profile-mobile">'+esc(profile.mobile||profile.phone||"মোবাইল নম্বর পাওয়া যায়নি")+'</span><span class="member-profile-code">সদস্য আইডি: <strong>'+esc(profile.code||"যাচাই হচ্ছে")+'</strong></span></div>';
 $("member-overview-name").textContent=profile.name||memberSession?.user?.user_metadata?.full_name||"সদস্য";
 $("member-overview-code").textContent=profile.code?"সদস্য আইডি: "+profile.code:"সদস্য আইডি যাচাই হচ্ছে";
}
function setMember(on){document.body.classList.toggle("is-member",on);$("member-dashboard").classList.toggle("hidden",!on);$("member-auth").classList.toggle("hidden",on);if(on)renderMemberSummary();else $("member-auth").classList.remove("hidden");syncDashboardFeature()}
async function uploadMemberAvatar(file){
 if(!memberSession?.access_token)throw Error("আবার লগইন করুন।");
 if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>2097152)throw Error("JPG, PNG বা WebP ছবি দিন (সর্বোচ্চ ২ MB)।");
 const uid=memberSession.user.id,ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type],path=uid+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+ext;
 const up=await fetch(SUPABASE_URL+"/storage/v1/object/member-avatars/"+path,{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":file.type,"x-upsert":"false"},body:file});
 if(!up.ok)throw Error("ছবি আপলোড হয়নি: "+(await up.text()).slice(0,200));
 const saved=await fetch(SUPABASE_URL+"/rest/v1/rpc/qss_set_member_avatar",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({p_avatar_path:path})});
 if(!saved.ok){await fetch(SUPABASE_URL+"/storage/v1/object/member-avatars/"+path,{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token}});throw Error("প্রোফাইল সংরক্ষণ হয়নি: "+(await saved.text()).slice(0,180));}
 const previous=memberSession.qssProfile?.avatar_path;memberSession.qssProfile={...memberSession.qssProfile,avatar_path:path};localStorage.setItem("qss_member_session",JSON.stringify(memberSession));renderMemberSummary();
 if(previous)fetch(SUPABASE_URL+"/storage/v1/object/member-avatars/"+previous.split("/").map(encodeURIComponent).join("/"),{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token}}).catch(()=>{});
}
function paperPaymentKey(method){return ({bKash:"payment_bkash",Nagad:"payment_nagad",Rocket:"payment_rocket",CellFin:"payment_cellfin",Bank:"payment_bank"})[method]||""}
function renderPaperPaymentHint(){const method=$("paper-method")?.value,key=paperPaymentKey(method),row=cache.settings.find(x=>x.key===key);$("paper-payment-info").textContent=method?(row?.value||"পেমেন্ট তথ্য এখনো যোগ করা হয়নি। প্রয়োজনে Admin-এর সঙ্গে যোগাযোগ করুন।"):"পেমেন্ট মাধ্যম নির্বাচন করলে পরিশোধের নির্দেশনা দেখানো হবে।"}
const QSS_BOARDS=["আল-হাইআতুল উলয়া লিল জামিআতিল কওমিয়া বাংলাদেশ","বেফাকুল মাদারিসিল কওমিয়া গওহরডাঙ্গা বাংলাদেশ","আঞ্জুমানে ইত্তেহাদুল মাদারিস বাংলাদেশ","আযাদ দ্বীনী এদারায়ে তালীম বাংলাদেশ","তানযীমুল মাদারিসিদ দ্বীনিয়া বাংলাদেশ","জাতীয় দ্বীনি মাদ্রাসা শিক্ষাবোর্ড বাংলাদেশ"];
function renderPaperOrderForm(){
 const boards=(cache.paper_boards||[]).filter(x=>x.is_active).sort((a,b)=>a.sort_order-b.sort_order).map(x=>x.board_name);const old=$("paper-board").value;
 $("paper-board").innerHTML='<option value="">বোর্ড নির্বাচন করুন</option>'+boards.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 if(boards.includes(old))$("paper-board").value=old;
 updatePaperClasses();updatePaperSubjects();renderPaperPaymentHint();
}
function updatePaperClasses(){
 const board=$("paper-board").value,old=$("paper-class").value;
 const gender=$("paper-gender").value;const classes=(cache.paper_classes||[]).filter(x=>x.board_name===board&&x.madrasa_gender===gender&&x.is_active).sort((a,b)=>a.sort_order-b.sort_order).map(x=>x.class_name);
 $("paper-class").innerHTML='<option value="">'+(classes.length?"শ্রেণী নির্বাচন করুন":"এই বোর্ড ও ধরনের জন্য শ্রেণি যোগ করা হয়নি")+'</option>'+classes.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 $("paper-class").disabled=!board||!classes.length;if(classes.includes(old))$("paper-class").value=old;
 updatePaperSubjects();
}
function updatePaperSubjects(){
 const board=$("paper-board").value,cls=$("paper-class").value,old=$("paper-subject").value;
 const gender=$("paper-gender").value;const subjects=cache.paper_subjects.filter(x=>x.board===board&&x.madrasa_gender===gender&&x.class_name===cls&&x.is_active);
 $("paper-subject").innerHTML='<option value="">বিষয় নির্বাচন করুন</option>'+subjects.map(x=>'<option value="'+esc(x.subject_id)+'">'+esc(x.subject_name)+' • '+esc(x.book_code||'কোড তৈরি হচ্ছে')+'</option>').join('');
 $("paper-subject").disabled=!board||!cls;if(subjects.some(x=>x.subject_id===old))$("paper-subject").value=old;
 updatePaperPrice();
}
function updatePaperPrice(){const item=cache.paper_subjects.find(x=>x.subject_id===$("paper-subject").value);$("paper-price").value=item?"৳ "+Number(item.price).toLocaleString("bn-BD"):"বিষয় নির্বাচন করুন"}
async function renderMemberPaperOrders(){
 const el=$("member-paper-orders");if(!el)return;const rows=cache.question_paper_orders||[];
 if(!rows.length){el.innerHTML='<div class="empty">এখনো কোনো উত্তরপত্র ক্রয়ের অনুরোধ করেননি।</div>';return}
 const tableRows=await Promise.all(rows.map(async o=>{
  let action="—";
  if(o.status==="approved"&&o.file_path){
   try{
    const r=await fetch(SUPABASE_URL+"/storage/v1/object/sign/question-papers/"+o.file_path.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({expiresIn:3600})});
    const d=await r.json();if(!r.ok)throw Error(d.message||"PDF link unavailable");
    let u=d.signedURL||d.signedUrl||"",href=u.startsWith("http")?u:SUPABASE_URL+"/storage/v1"+u;
    action='<a class="qss-pdf-icon-btn" data-qss-download data-type="answer" data-id="'+esc(o.order_id)+'" data-label="'+esc(o.subject_name)+'" target="_blank" rel="noopener" href="'+esc(href)+'">📄 PDF দেখুন</a> <a href="'+esc(href+(href.includes("?")?"&":"?")+"download="+encodeURIComponent((o.order_code||"answer")+".pdf"))+'" target="_blank" rel="noopener">ডাউনলোড</a>';
   }catch(e){action='<span class="status">PDF লিংক তৈরি করা যায়নি</span>'}
  }else if(o.status==="pending")action='<span class="status">অনুমোদনের অপেক্ষায়</span>';
  return '<tr><td>'+(o.created_at?new Date(o.created_at).toLocaleDateString("bn-BD"):"—")+'</td><td>'+esc(o.order_code||"অনুমোদনের পর কোড")+'</td><td>'+esc(o.subject_name||"—")+'</td><td>'+esc(o.board||"—")+'</td><td>'+esc(o.class_name||"—")+'</td><td>৳'+Number(o.amount||0).toLocaleString("bn-BD")+'</td><td>'+esc(o.payment_method||"—")+'</td><td><span class="qss-status-pill '+(o.status==="approved"?"published":o.status==="rejected"?"unpublished":"neutral")+'">'+(o.status==="approved"?"অনুমোদিত":o.status==="rejected"?"বাতিল":"যাচাইাধীন")+'</span></td><td>'+action+(o.admin_note?'<small class="qss-table-note">'+esc(o.admin_note)+'</small>':'')+'</td></tr>';
 }));
 el.innerHTML='<div class="qss-volume-table-wrap"><table class="qss-volume-table"><thead><tr><th>তারিখ</th><th>কিতাব কোড</th><th>কিতাব</th><th>বোর্ড</th><th>জামাত</th><th>মূল্য</th><th>পেমেন্ট</th><th>অবস্থা</th><th>PDF / মন্তব্য</th></tr></thead><tbody>'+tableRows.join("")+'</tbody></table></div>';qssEnhanceTables(el);
}
let qssInvoiceCandidates={};
function qssInvoiceSnapshot(source,typeLabel,user,items,payment,date,status,extra={}){const total=items.reduce((n,i)=>n+Number(i.amount||0),0);return {source_type:source.type,source_id:String(source.id),user_id:source.user_id,snapshot:{member:{name:user?.name||"—",member_code:user?.member_code||user?.code||"—",mobile:user?.mobile||"—",email:user?.email||"—"},order:{type_label:typeLabel,source_id:String(source.id),display_no:source.display_no||"",date:date||new Date().toISOString(),source_status:status||"—"},items,payment:payment||{},extra},total_amount:total};}
async function loadAdminInvoices(){
 const el=$("admin-invoice-list");if(!el)return;if(!hasAdminPermission("invoices")){el.innerHTML='<div class="empty">ইনভয়েস ব্যবস্থাপনার অনুমতি নেই।</div>';return;}
 el.innerHTML='<div class="empty">সব অর্ডার সংগ্রহ করা হচ্ছে...</div>';
 const safe=(...args)=>api(...args).catch(e=>{console.warn("Invoice source unavailable",args[0],e);return [];});
 const [invoices,legacy,qpo,answerReq,pastPurchases,volumePurchases,history]=await Promise.all([
  safe("qss_invoices","GET","select=*&order=created_at.desc"),
  safe("orders","GET","select=*&order=order_date.desc"),
  safe("question_paper_orders","GET","select=*&order=created_at.desc"),
  safe("answer_purchase_requests","GET","select=*&order=created_at.desc"),
  safe("qss_paper_purchases","GET","select=*&order=created_at.desc"),
  safe("qss_volume_purchases","GET","select=*&order=created_at.desc"),
  safe("qss_order_status_history","GET","select=*&order=created_at.desc&limit=500")
 ]);
 const owners=await safe("users","GET","select=user_id,name,member_code,code,mobile,email");cache.qss_invoice_profiles=owners||[];cache.qss_invoices=invoices||[];cache.qss_order_status_history=history||[];qssInvoiceCandidates={};
 const candidates=[];
 const add=(record)=>{if(!record||!record.user_id)return;const key=record.source_type+"::"+record.source_id;qssInvoiceCandidates[key]=record;candidates.push(record);};
 for(const o of legacy||[]){const owner=(owners||[]).find(x=>x.user_id===o.user_id)||{};add(qssInvoiceSnapshot({type:"orders",id:o.order_id,display_no:o.display_order_no,user_id:o.user_id},"সাধারণ বই/পণ্য অর্ডার",owner,[{description:"বই/পণ্য: "+(o.book_id||"—"),quantity:1,unit_price:Number(o.final_amount??o.amount??0),amount:Number(o.final_amount??o.amount??0)}],{method:o.payment_method,transaction_id:o.transaction_id,status:o.payment_status},o.order_date,o.payment_status,{discount:Number(o.discount_amount||0),delivery_status:o.delivery_status}));}
 for(const o of qpo||[]){const owner=(owners||[]).find(x=>x.user_id===o.user_id)||{};add(qssInvoiceSnapshot({type:"question_paper_orders",id:o.order_id,display_no:o.display_order_no,user_id:o.user_id},"প্রশ্নপত্র অর্ডার",owner,[{description:o.subject_name,quantity:1,unit_price:Number(o.amount||0),amount:Number(o.amount||0)}],{method:o.payment_method,transaction_id:o.transaction_id,status:o.status},o.created_at,o.status,{order_code:o.order_code,board:o.board,class_name:o.class_name,madrasa_gender:o.madrasa_gender,applicant_type:o.applicant_type,member_code:o.member_code}));}
 for(const o of answerReq||[]){const owner=(owners||[]).find(x=>x.user_id===o.buyer_id)||{};add(qssInvoiceSnapshot({type:"answer_purchase_requests",id:o.request_id,display_no:o.display_order_no,user_id:o.buyer_id},"তৈরি উত্তরপত্র ক্রয়",owner,[{description:"মার্কেটপ্লেস উত্তরপত্র • তালিকা: "+(o.listing_id||"—"),quantity:1,unit_price:Number(o.amount||0),amount:Number(o.amount||0)}],{method:o.payment_method,transaction_id:o.transaction_id,sender_mobile:o.sender_mobile,status:o.status},o.created_at,o.status,{listing_id:o.listing_id}));}
 for(const o of pastPurchases||[]){const owner=(owners||[]).find(x=>x.user_id===o.user_id)||{};add(qssInvoiceSnapshot({type:"qss_paper_purchases",id:o.purchase_id,display_no:o.display_order_no,user_id:o.user_id},"বিগত বছরের প্রশ্নপত্র",owner,[{description:"প্রশ্নপত্র আইডি: "+(o.paper_id||"—"),quantity:1,unit_price:Number(o.amount||0),amount:Number(o.amount||0)}],{method:o.payment_method,transaction_id:o.transaction_id,status:o.status},o.created_at,o.status,{paper_id:o.paper_id}));}
 for(const o of volumePurchases||[]){const owner=(owners||[]).find(x=>x.user_id===o.user_id)||{};add(qssInvoiceSnapshot({type:"qss_volume_purchases",id:o.purchase_id,display_no:o.display_order_no,user_id:o.user_id},"ভলিউম ক্রয়",owner,[{description:"ভলিউম আইডি: "+(o.volume_id||"—"),quantity:1,unit_price:Number(o.amount||0),amount:Number(o.amount||0)}],{method:o.payment_method,transaction_id:o.transaction_id,status:o.status},o.created_at,o.status,{volume_id:o.volume_id}));}
 const existing=new Map((invoices||[]).map(x=>[x.source_type+"::"+x.source_id,x]));
 candidates.sort((a,b)=>new Date(b.snapshot.order.date)-new Date(a.snapshot.order.date));
 const rows=candidates.map(c=>{const key=c.source_type+"::"+c.source_id,inv=existing.get(key),member=c.snapshot.member,items=c.snapshot.items||[],payment=c.snapshot.payment||{},meta=c.snapshot.extra||{};const status=inv?.status||"ইনভয়েস তৈরি হয়নি";const approver=inv?.invoice_snapshot?.approval?.approver_name||(owners||[]).find(x=>x.user_id===inv?.approved_by)?.name||"—";const approvedAt=inv?.approved_at?new Date(inv.approved_at).toLocaleString("bn-BD"):"—";const action=inv?(inv.status==="pending"?'<button class="btn btn-primary btn-small" data-invoice-approve="'+esc(inv.invoice_id)+'">অনুমোদন</button><button class="btn btn-danger btn-small" data-invoice-reject="'+esc(inv.invoice_id)+'">বাতিল</button>':inv.status==="approved"?'<button class="btn btn-soft btn-small" data-invoice-admin-print="'+esc(inv.invoice_id)+'">ইনভয়েস দেখুন</button>':'<span class="status">বাতিল</span>'):'<button class="btn btn-soft btn-small" data-invoice-create="'+esc(key)+'">ইনভয়েস তৈরি</button>';return '<tr><td>'+esc(c.snapshot.order.display_no||c.source_id)+'</td><td>'+esc(member.name)+'<small>'+esc(member.mobile)+' • '+esc(member.member_code)+'</small></td><td>'+esc(c.snapshot.order.type_label)+'</td><td class="qss-invoice-detail">'+items.map(i=>esc(i.description)).join(", ")+'<small>'+esc(meta.board||"")+' '+esc(meta.class_name||"")+' '+esc(meta.exam_year||"")+'</small></td><td>৳'+Number(c.total_amount||0).toLocaleString("bn-BD")+'</td><td>'+esc(payment.method||"—")+'<small>Trx: '+esc(payment.transaction_id||"—")+'</small></td><td>'+new Date(c.snapshot.order.date).toLocaleString("bn-BD")+'</td><td>'+esc(approver)+'<small>'+esc(approvedAt)+'</small></td><td><span class="badge '+(inv?.status==="approved"?"ok":inv?.status==="rejected"?"off":"wait")+'">'+esc(status==="pending"?"অপেক্ষমাণ":status==="approved"?"অনুমোদিত":status==="rejected"?"বাতিল":status)+'</span>'+(inv?'<small>'+esc(inv.invoice_no)+'</small>':'')+'</td><td><div class="qss-invoice-actions">'+action+'</div></td></tr>';}).join("");
 el.innerHTML='<div class="toolbar"><input class="qss-invoice-filter" id="invoice-search" placeholder="অর্ডার, সদস্য বা বিষয় দিয়ে খুঁজুন"><span class="status">মোট অর্ডার: '+candidates.length+' • ইনভয়েস: '+(invoices||[]).length+'</span></div>'+(rows?'<div class="qss-invoice-wrap"><table class="qss-invoice-table"><thead><tr><th>অর্ডার আইডি</th><th>সদস্য</th><th>অর্ডারের ধরন</th><th>বিস্তারিত বিবরণ</th><th>মোট মূল্য</th><th>পেমেন্ট তথ্য</th><th>অর্ডারের তারিখ</th><th>অনুমোদনকারী ও সময়</th><th>ইনভয়েস অবস্থা</th><th>কার্যক্রম</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty">এখনো কোনো অর্ডার পাওয়া যায়নি।</div>');
 $("invoice-summary").textContent="সকল উৎসের অর্ডার একত্রে দেখানো হচ্ছে। অনুমোদিত ইনভয়েস সদস্য ড্যাশবোর্ডে দেখা যাবে।";
 renderAdminOrderHistory();
}
function renderAdminOrderHistory(){
 const el=$("admin-order-history-list");if(!el)return;
 const rows=cache.qss_order_status_history||[],profiles=cache.qss_invoice_profiles||[];
 const stageLabel={payment_status:"পেমেন্ট",delivery_status:"ডেলিভারি",order_status:"অর্ডার",invoice_status:"ইনভয়েস"};
 const sourceLabel={orders:"সাধারণ অর্ডার",question_paper_orders:"প্রশ্নপত্র অর্ডার",answer_purchase_requests:"উত্তরপত্র ক্রয়",qss_paper_purchases:"বিগত বছরের প্রশ্ন",qss_volume_purchases:"ভলিউম ক্রয়"};
 el.innerHTML=rows.length?'<div class="qss-invoice-wrap"><table class="qss-invoice-table"><thead><tr><th>অর্ডার নম্বর</th><th>সদস্য</th><th>ধরন</th><th>ধাপ</th><th>অবস্থা</th><th>নোট</th><th>সময়</th></tr></thead><tbody>'+rows.map(x=>{const u=profiles.find(p=>p.user_id===x.user_id)||{};return '<tr><td>'+esc(x.display_order_no||x.source_id)+'</td><td>'+esc(u.name||u.email||"সদস্য")+'<small>'+esc(u.member_code||u.code||"")+'</small></td><td>'+esc(sourceLabel[x.source_type]||x.source_type)+'</td><td>'+esc(stageLabel[x.stage]||x.stage)+'</td><td>'+esc(x.status)+'</td><td>'+esc(x.note||"—")+'</td><td>'+new Date(x.created_at).toLocaleString("bn-BD")+'</td></tr>'}).join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো অর্ডার স্ট্যাটাস ইতিহাস নেই।</div>';
}
function qssBanglaNumberWords(value){
 const n=Math.floor(Math.abs(Number(value)||0));
 const words=["শূন্য","এক","দুই","তিন","চার","পাঁচ","ছয়","সাত","আট","নয়","দশ","এগারো","বারো","তেরো","চৌদ্দ","পনেরো","ষোলো","সতেরো","আঠারো","উনিশ","বিশ","একুশ","বাইশ","তেইশ","চব্বিশ","পঁচিশ","ছাব্বিশ","সাতাশ","আটাশ","ঊনত্রিশ","ত্রিশ","একত্রিশ","বত্রিশ","তেত্রিশ","চৌত্রিশ","পঁয়ত্রিশ","ছত্রিশ","সাঁইত্রিশ","আটত্রিশ","ঊনচল্লিশ","চল্লিশ","একচল্লিশ","বিয়াল্লিশ","তেতাল্লিশ","চুয়াল্লিশ","পঁয়তাল্লিশ","ছেচল্লিশ","সাতচল্লিশ","আটচল্লিশ","ঊনপঞ্চাশ","পঞ্চাশ","একান্ন","বাহান্ন","তিপ্পান্ন","চুয়ান্ন","পঞ্চান্ন","ছাপ্পান্ন","সাতান্ন","আটান্ন","ঊনষাট","ষাট","একষট্টি","বাষট্টি","তেষট্টি","চৌষট্টি","পঁয়ষট্টি","ছেষট্টি","সাতষট্টি","আটষট্টি","ঊনসত্তর","সত্তর","একাত্তর","বাহাত্তর","তিয়াত্তর","চুয়াত্তর","পঁচাত্তর","ছিয়াত্তর","সাতাত্তর","আটাত্তর","ঊনআশি","আশি","একাশি","বিরাশি","তিরাশি","চুরাশি","পঁচাশি","ছিয়াশি","সাতাশি","আটাশি","ঊননব্বই","নব্বই","একানব্বই","বিরানব্বই","তিরানব্বই","চুরানব্বই","পঁচানব্বই","ছিয়ানব্বই","সাতানব্বই","আটানব্বই","নিরানব্বই"];
 const under100=x=>words[x]||"";
 const under1000=x=>x<100?under100(x):under100(Math.floor(x/100))+"শ"+(x%100?" "+under100(x%100):"");
 if(!n)return words[0];
 let rest=n,out=[];
 const units=[[10000000,"কোটি"],[100000,"লক্ষ"],[1000,"হাজার"],[100,""]];
 for(const [size,label] of units){if(rest>=size){const count=Math.floor(rest/size);out.push(size===100?under100(count)+"শ":(count>=100?under1000(count):under100(count))+(label?" "+label:""));rest%=size;}}
 if(rest)out.push(under100(rest));
 return out.join(" ").replace(/\\s+/g," ").trim();
}
function qssMoneyInWords(amount){
 const value=Math.max(0,Number(amount)||0),taka=Math.floor(value+0.000001),poisha=Math.round((value-taka)*100);
 return qssBanglaNumberWords(taka)+" টাকা"+(poisha?" "+qssBanglaNumberWords(poisha)+" পয়সা":" মাত্র");
}
function qssInvoicePrint(inv,autoPrint=true){
 const snap=inv.invoice_snapshot||{},member=snap.member||{},order=snap.order||{},payment=snap.payment||{},items=snap.items||[],extra=snap.extra||{},approval=snap.approval||{};
 const en=v=>String(v??"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
 const num=v=>Number(v||0).toLocaleString("en-US");
 const date=v=>v?new Date(v).toLocaleString("en-GB",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:true}):"—";
 const approvedAt=date(inv.approved_at);
 const w=window.open("","_blank");if(!w){alert("পপ-আপ অনুমতি দিন।");return;}
 const bnGender=v=>({"female":"ছাত্রী মাদ্রাসা","male":"ছাত্র মাদ্রাসা","both":"উভয়"}[String(v??"").trim().toLowerCase()]||v);const bnApplicant=v=>({"mumtahin":"মুমতাহিন","student":"শিক্ষার্থী","guardian":"অভিভাবক","teacher":"শিক্ষক","other":"অন্যান্য"}[String(v??"").trim().toLowerCase()]||v);const info=[["নাম",member.name],["সদস্য কোড",member.member_code],["আবেদনকারীর ধরন",bnApplicant(extra.applicant_type)],["বোর্ড",extra.board],["মাদরাসার ধরন",bnGender(extra.madrasa_gender)],["শ্রেণি/জামাত",extra.class_name],["বিষয়/কিতাব",extra.subject_name],["মোবাইল",member.mobile],["ইমেইল",member.email],["শিক্ষাবর্ষ",extra.exam_year]].filter(x=>x[1]&&x[1]!=="—");
 const boardInfo=info.find(x=>x[0]==="বোর্ড");
 const pairedInfo=info.filter(x=>x[0]!=="বোর্ড");
 const infoRows=[];for(let i=0;i<pairedInfo.length;i+=2){const a=pairedInfo[i],b=pairedInfo[i+1];infoRows.push('<tr><th>'+esc(a[0])+'</th><td>'+esc(en(a[1]))+'</td>'+(b?'<th>'+esc(b[0])+'</th><td>'+esc(en(b[1]))+'</td>':'<th></th><td></td>')+'</tr>')}
 const details=info.length?'<table class="invoice-info-table"><tbody>'+(boardInfo?'<tr><th>বোর্ড</th><td colspan="3">'+esc(en(boardInfo[1]))+'</td></tr>':'')+infoRows.join("")+'</tbody></table>':'<div class="empty">সদস্যের তথ্য পাওয়া যায়নি।</div>';
 const discount=Number(extra.discount||0);
 w.document.write('<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(en(inv.invoice_no))+'</title><style>*{box-sizing:border-box}html,body{font-family:Arial,"Noto Sans Bengali",sans-serif;color:#172b25;line-height:1.2!important}body{position:relative;margin:28px auto;padding:0 24px;max-width:900px;font-size:14px}body:before{content:"";position:fixed;inset:0;background-image:url("https://qss-inky.vercel.app/favicon.svg");background-repeat:no-repeat;background-position:center center;background-size:330px 330px;opacity:.075;pointer-events:none;z-index:-1}header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #17664e;padding-bottom:16px}header img{width:68px;height:68px}h1{font-size:25px;margin:0 0 7px;color:#17664e}header p{margin:0;color:#52665d}.topline{display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap;margin:18px 0}.meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;padding:12px;background:#f5f8f6;border:1px solid #dce7e0;border-radius:8px;margin:12px 0}.section{margin:18px 0}.section h3{font-size:15px;color:#17664e;margin:0 0 10px}.meta{line-height:1.2!important;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0}.meta div{padding:1px 4px;border-bottom:1px solid #e0e8e3;line-height:1.2!important}.invoice-info-table{width:100%;border-collapse:collapse;margin:0 0 12px;table-layout:fixed;line-height:1!important}.invoice-info-table th,.invoice-info-table td{border:1px solid #d8e2dc;padding:5px 7px;line-height:1!important;text-align:left!important;vertical-align:top;overflow-wrap:anywhere}.invoice-info-table th{width:13%;background:#f3f7f4;font-weight:700}.invoice-info-table td{width:37%;}table{width:100%;border-collapse:collapse;margin:16px 0;line-height:1.2!important}th,td{border:1px solid #ccd8d2;padding:10px;text-align:left;line-height:1.2!important}th{background:#eef5f1}table th:nth-child(3),table td:nth-child(3),table th:nth-child(4),table td:nth-child(4){text-align:center!important}table th:nth-child(5),table td:nth-child(5){text-align:right!important}.totals{margin-left:auto;width:min(100%,390px)}.totals div{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #dbe5df}.total{font-size:19px;font-weight:bold;color:#155b43}.words{padding:12px;background:#f3f8f4;border-left:4px solid #18835d;margin:12px 0;line-height:1.2!important;text-align:right!important}.approval{margin-top:28px;padding:14px;border:1px dashed #94aa9d;border-radius:8px;line-height:1.2!important}.approval strong{color:#17664e}.foot{margin-top:28px;text-align:center;color:#64756c;font-size:12px;border-top:1px solid #dbe5df;padding-top:12px}@media(max-width:600px){body{padding:0 12px;margin:14px auto}.meta,.meta-grid{grid-template-columns:1fr}.invoice-info-table th{width:18%}.invoice-info-table td{width:32%}header img{width:54px;height:54px}}@media print{body{margin:0 auto;padding:0 12mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}body:before{position:fixed;opacity:.075}button{display:none}}</style></head><body><header><img src="https://qss-inky.vercel.app/favicon.svg" alt="QSS"><div><h1>QSS — অফিসিয়াল ইনভয়েস</h1><p>অর্ডার ও পেমেন্টের অনুমোদিত রসিদ</p></div></header><div class="topline"><div><strong>ইনভয়েস নম্বর: '+esc(en(inv.invoice_no))+'</strong><br><strong>ইস্যুর তারিখ: '+date(inv.created_at)+'</strong></div><div><strong>অর্ডার নম্বর: '+esc(en(extra.order_code||order.display_no||order.source_id||inv.source_id))+'</strong><br><strong>অর্ডারের ধরন: '+esc(order.type_label||inv.source_type)+'</strong></div></div><div class="section"><h3>সদস্যের তথ্য</h3>'+details+'</div><div class="section"><h3>অর্ডারের বিবরণ</h3><table><thead><tr><th>ক্রম</th><th>বিবরণ</th><th>পরিমাণ</th><th>একক মূল্য</th><th>মোট</th></tr></thead><tbody>'+items.map((it,n)=>'<tr><td>'+num(n+1)+'</td><td>'+esc(it.description)+'</td><td>'+num(it.quantity||1)+'</td><td>৳'+num(it.unit_price||0)+'</td><td>৳'+num(it.amount||0)+'</td></tr>').join("")+'</tbody></table></div><div class="totals">'+(discount?'<div><span>ছাড়</span><b>− ৳'+num(discount)+'</b></div>':'')+'<div class="total"><span>সর্বমোট</span><span>৳'+num(inv.total_amount||0)+'</span></div></div><div class="words"><b>কথায়:</b> '+qssMoneyInWords(inv.total_amount)+'</div><div class="section"><h3>পেমেন্টের তথ্য</h3><div class="meta payment-meta"><div><b>মাধ্যম:</b> '+esc(en(payment.method||"—"))+'</div><div><b>ট্রানজ্যাকশন আইডি:</b> '+esc(en(payment.transaction_id||"—"))+'</div><div><b>পেমেন্ট অবস্থা:</b> '+esc(en(payment.status||"—"))+'</div><div><b>প্রেরকের মোবাইল:</b> '+esc(en(payment.sender_mobile||"—"))+'</div></div></div><div class="approval"><strong>অনুমোদন ও যাচাই</strong><br>অনুমোদনকারী: '+esc(en(approval.approver_name||approval.approver_email||inv.approved_by_name||"প্রশাসনিক কর্তৃপক্ষ"))+'<br>অ্যাডমিন আইডি: '+esc(en(inv.approved_by||"—"))+'<br>অনুমোদনের সময়: '+approvedAt+'<br><span>এই ইনভয়েসটি QSS কর্তৃপক্ষ কর্তৃক যাচাইকৃত ও অনুমোদিত।</span></div><div class="foot">QSS • Questions Solve Site<br>এটি একটি কম্পিউটার-জেনারেটেড ইনভয়েস; স্বাক্ষরের প্রয়োজন নেই।</div></body></html>');
 w.document.close();w.focus();setTimeout(()=>w.print(),350);
}
document.addEventListener("click",async e=>{const refresh=e.target.closest("#invoice-refresh");if(refresh){await loadAdminInvoices();return;}const create=e.target.closest("[data-invoice-create]");if(create){const rec=qssInvoiceCandidates[create.dataset.invoiceCreate];if(!rec){alert("অর্ডারের তথ্য পাওয়া যায়নি। রিফ্রেশ করুন।");return;}create.disabled=true;try{await api("qss_invoices","POST","", {source_type:rec.source_type,source_id:rec.source_id,user_id:rec.user_id,invoice_snapshot:rec.snapshot,total_amount:rec.total_amount,status:"pending"});await loadAdminInvoices();}catch(err){alert("ইনভয়েস তৈরি হয়নি: "+err.message);create.disabled=false;}return;}const approve=e.target.closest("[data-invoice-approve]");if(approve){approve.disabled=true;try{const current=(cache.qss_invoices||[]).find(x=>x.invoice_id===approve.dataset.invoiceApprove);const profile=(cache.qss_invoice_profiles||[]).find(x=>x.user_id===adminSession.user.id)||{};const authMeta=adminSession.user.user_metadata||{};const approverName=profile.name||authMeta.full_name||authMeta.name||adminSession.user.email||"প্রশাসনিক কর্তৃপক্ষ";const approvedAt=new Date().toISOString();const snapshot={...(current?.invoice_snapshot||{}),approval:{approver_name:approverName,approver_email:adminSession.user.email||"",approver_member_code:profile.member_code||profile.code||"",approved_at:approvedAt}};await api("qss_invoices","PATCH","invoice_id=eq."+encodeURIComponent(approve.dataset.invoiceApprove),{status:"approved",approved_at:approvedAt,approved_by:adminSession.user.id,invoice_snapshot:snapshot});await loadAdminInvoices();alert("ইনভয়েস অনুমোদিত হয়েছে এবং সদস্য ড্যাশবোর্ডে কপি যুক্ত হয়েছে।");}catch(err){alert("অনুমোদন হয়নি: "+err.message);approve.disabled=false;}return;}const reject=e.target.closest("[data-invoice-reject]");if(reject){try{await api("qss_invoices","PATCH","invoice_id=eq."+encodeURIComponent(reject.dataset.invoiceReject),{status:"rejected"});await loadAdminInvoices();}catch(err){alert(err.message);}return;}const preview=e.target.closest("[data-invoice-preview]");if(preview){const inv=(cache.qss_invoices||[]).find(x=>x.invoice_id===preview.dataset.invoicePreview);if(inv)qssInvoicePrint(inv,false);return;}const print=e.target.closest("[data-invoice-print],[data-invoice-admin-print]");if(print){const id=print.dataset.invoicePrint||print.dataset.invoiceAdminPrint;const inv=(cache.qss_invoices||[]).find(x=>x.invoice_id===id);if(inv)qssInvoicePrint(inv,true);return;}});
document.addEventListener("input",e=>{if(e.target.id==="invoice-search"){const q=qssNormalizeSearch(e.target.value);document.querySelectorAll("#admin-invoice-list tbody tr").forEach(row=>row.hidden=!qssNormalizeSearch(row.textContent).includes(q));}else if(e.target.id==="audit-search"){const q=qssNormalizeSearch(e.target.value);document.querySelectorAll("#admin-audit-log tbody tr").forEach(row=>row.hidden=!qssNormalizeSearch(row.dataset.auditSearch||row.textContent).includes(q));}});
function renderAdminPaperOrders(){
 const el=$("admin-paper-orders");if(!el)return;
 const rows=(cache.question_paper_orders||[]).slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
 const pending=rows.filter(x=>String(x.status||"").trim().toLowerCase()==="pending");
 $("pending-paper-count").textContent=pending.length+"টি অপেক্ষমাণ";
 const table=(items,isPending)=>items.length?'<div class="table-wrap"><table class="admin-order-table"><thead><tr><th>অর্ডার / কিতাব কোড</th><th>সদস্য</th><th>বোর্ড ও শ্রেণি</th><th>মূল্য</th><th>পেমেন্ট তথ্য</th><th>তারিখ</th><th>অবস্থা</th><th>কার্যক্রম</th></tr></thead><tbody>'+items.map(o=>{
  const user=cache.users.find(u=>u.user_id===o.user_id)||{},status=String(o.status||"").toLowerCase();
  const action=status==="pending"?'<input type="file" accept="application/pdf,.pdf" id="paper-file-'+esc(o.order_id)+'" aria-label="PDF নির্বাচন"><button class="btn btn-primary btn-small" data-paper-approve="'+esc(o.order_id)+'">PDF আপলোড ও অনুমোদন</button><button class="btn btn-danger btn-small" data-paper-reject="'+esc(o.order_id)+'">বাতিল</button>':(o.file_path?'<span class="status">PDF সংযুক্ত</span>':'—');
  return '<tr><td>'+(o.order_code?'<b>'+esc(o.order_code)+'</b>':'<span class="status">অনুমোদনের পর কোড</span>')+'<br>'+esc(o.subject_name||"—")+'<br><small>'+esc(o.order_id)+'</small></td><td>'+esc(user.name||"—")+'<br>'+esc(user.mobile||"—")+'<br>সদস্য কোড: '+esc(o.member_code||"—")+'</td><td>'+esc(o.board||"—")+'<br>'+esc(o.class_name||"—")+'<br>'+(o.madrasa_gender==="male"?"পুরুষ":"মহিলা")+'</td><td>৳'+Number(o.amount||0).toLocaleString("bn-BD")+'</td><td>'+esc(o.payment_method||"—")+'<br>TrxID: <b>'+esc(o.transaction_id||"—")+'</b></td><td>'+new Date(o.created_at).toLocaleString("bn-BD")+'</td><td><span class="badge '+(status==="approved"?"ok":status==="rejected"?"off":"wait")+'">'+(status==="approved"?"অনুমোদিত":status==="rejected"?"বাতিল":"পেন্ডিং")+'</span></td><td>'+action+'</td></tr>';
 }).join("")+'</tbody></table></div>':'<div class="empty">'+(isPending?"কোনো পেন্ডিং অর্ডার নেই।":"এখনো কোনো অর্ডার জমা হয়নি।")+'</div>';
 el.innerHTML='<h3>⏳ পেন্ডিং অর্ডার ('+pending.length+')</h3>'+table(pending,true)+'<div class="divider"></div><h3>📋 সকল অর্ডার ('+rows.length+')</h3>'+table(rows,false);
}
function loadPaperPaymentFields(){const map={bkash:"payment_bkash",nagad:"payment_nagad",rocket:"payment_rocket",cellfin:"payment_cellfin",bank:"payment_bank"};for(const [id,key] of Object.entries(map)){const el=$("pay-"+id);if(el)el.value=cache.settings.find(x=>x.key===key)?.value||""}}
function renderMyQuestions(){const mine=cache.questions.filter(q=>q.user_id===memberSession?.user?.id);$("my-questions").innerHTML=mine.length?'<h3>আপনার প্রশ্নের অবস্থা</h3>'+mine.map(q=>'<article class="question"><h3>'+esc(q.question)+'</h3><p>অবস্থা: '+(q.status==="answered"?"উত্তর দেওয়া হয়েছে":q.status==="rejected"?"অনুমোদিত হয়নি":"উত্তরের অপেক্ষায়")+' • '+new Date(q.created_at).toLocaleDateString("bn-BD")+'</p>'+(q.answer?'<div class="answer">'+esc(q.answer)+'</div>':'')+'</article>').join(''):'<p class="empty">আপনি এখনো কোনো প্রশ্ন জমা দেননি।</p>'}
async function authUser(session){const r=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token}});if(!r.ok)throw Error("সেশন যাচাই করা যায়নি");return r.json()}
async function refreshMemberSession(){if(!memberSession?.refresh_token)return false;try{const r=await fetch(SUPABASE_URL+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:memberSession.refresh_token})});const s=await r.json();if(!r.ok||!s.access_token)throw Error("সেশন নবায়ন করা যায়নি");s.user=await authUser(s);memberSession=s;localStorage.setItem("qss_member_session",JSON.stringify(s));return true}catch(e){memberSession=null;localStorage.removeItem("qss_member_session");setMember(false);return false}}
async function activateMember(session){const u=session?.user||await authUser(session);if(["super_admin","admin"].includes(u.app_metadata?.role)){adminSession={...session,user:u};localStorage.setItem("qss_admin_session",JSON.stringify(adminSession));memberSession=null;localStorage.removeItem("qss_member_session");setAdmin(true);await loadAdmin();return}
 adminSession=null;localStorage.removeItem("qss_admin_session");session.user=u;qssMemberPanelLoads.clear();memberSession=session;const profiles=await api("users","GET","select=user_id,is_active,status,name,email,mobile,code,avatar_path&user_id=eq."+u.id);const profile=profiles[0];if(!profile||profile.is_active!==true||String(profile.status||"").toLowerCase()!=="approved"){memberSession=null;localStorage.removeItem("qss_member_session");throw Error(profile?.status==="rejected"?"আপনার নিবন্ধন আবেদন অনুমোদিত হয়নি। অ্যাডমিনের সঙ্গে যোগাযোগ করুন।":"আপনার নিবন্ধন আবেদন এখনো Admin Approval-এর অপেক্ষায় আছে। অনুমোদনের পর Login করতে পারবেন।");}session.qssProfile=profile;localStorage.setItem("qss_member_session",JSON.stringify(session));setMember(true);loadPublic().catch(err=>console.warn("QSS background data load failed:",err));}
function qssSessionNeedsRefresh(session,skewSeconds=90){const token=session?.access_token;if(!token)return true;try{const part=token.split(".")[1];if(!part)return false;const base64=part.replace(/-/g,"+").replace(/_/g,"/");const claims=JSON.parse(atob(base64.padEnd(Math.ceil(base64.length/4)*4,"=")));const exp=Number(claims.exp);return Number.isFinite(exp)&&exp>0&&exp<=Math.floor(Date.now()/1000)+skewSeconds}catch(e){return false}}
async function verify(session,signal){if(!session?.access_token||qssSessionNeedsRefresh(session))return false;const r=await fetch(SUPABASE_URL+"/auth/v1/user",{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token},signal});if(!r.ok)return false;const u=await r.json();if(!["super_admin","admin"].includes(u.app_metadata?.role))return false;if(u.app_metadata?.role==="admin"){const check=await fetch(SUPABASE_URL+"/rest/v1/rpc/is_qss_admin_active",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:"{}",signal});if(!check.ok||await check.json()!==true)return false}session.user=u;return true}
async function refreshAdminSession(){if(!adminSession?.refresh_token)return false;try{const r=await fetch(SUPABASE_URL+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({refresh_token:adminSession.refresh_token})});const s=await r.json();if(!r.ok||!s.access_token||!await verify(s))throw Error("সেশন নবায়ন করা যায়নি");adminSession=s;localStorage.setItem("qss_admin_session",JSON.stringify(s));return true}catch(e){adminSession=null;localStorage.removeItem("qss_admin_session");setAdmin(false);return false}}
function syncAdminLoginVisibility(){const box=$("admin");if(!box)return;const show=document.body.dataset.qssPage==="admin"||document.body.classList.contains("is-admin")||location.hash==="#admin";box.classList.toggle("hidden",!show);document.body.classList.toggle("admin-login-open",show&&!document.body.classList.contains("is-admin"));}
window.addEventListener("hashchange",syncAdminLoginVisibility);
function setAdmin(on){document.body.classList.toggle("is-admin",on);if(on){memberSession=null;localStorage.removeItem("qss_member_session");setMember(false)}else if(!memberSession){setMember(false)}$("admin-area").classList.toggle("hidden",!on);$("admin-logout").classList.toggle("hidden",!on);$("admin-login").classList.toggle("hidden",on);syncAdminLoginVisibility();document.querySelectorAll("[data-super-admin-only]").forEach(el=>el.classList.toggle("hidden",on&&!isSuperAdmin()));syncDashboardFeature();}
$("qss-home-content-form")?.addEventListener("submit",async e=>{e.preventDefault();const id=$("home-content-id").value;const body={content_type:$("home-content-type").value,title:$("home-content-title").value.trim(),body:$("home-content-body").value.trim()||null,media_url:$("home-content-media").value.trim()||null,link_url:$("home-content-link").value.trim()||null,metric_value:$("home-content-value").value===""?null:Number($("home-content-value").value),sort_order:Number($("home-content-order").value||0),is_active:$("home-content-active").checked,updated_at:new Date().toISOString()};try{if(id)await api("qss_homepage_content","PATCH","content_id=eq."+encodeURIComponent(id),body);else await api("qss_homepage_content","POST","",body);$("home-content-status").textContent="কনটেন্ট সংরক্ষিত হয়েছে।";resetHomepageForm();await loadAdmin()}catch(err){$("home-content-status").textContent="সংরক্ষণ ব্যর্থ: "+err.message}});
$("home-content-reset")?.addEventListener("click",resetHomepageForm);
document.addEventListener("click",async e=>{
 const side=e.target.closest("[data-sidebar-toggle]");if(side){const box=$("qss-home-sidebar"),open=box?.classList.toggle("open");side.setAttribute("aria-expanded",String(!!open));side.textContent=open?"✕ মেনু বন্ধ করুন":"☰ মেনু ও নোটিশ";if(open&&window.matchMedia("(max-width:700px)").matches)setTimeout(()=>box?.scrollIntoView({behavior:"smooth",block:"start"}),40);return}
 const menuLink=e.target.closest("#qss-home-sidebar a");if(menuLink){const box=$("qss-home-sidebar"),toggle=document.querySelector("[data-sidebar-toggle]");box?.classList.remove("open");if(toggle){toggle.setAttribute("aria-expanded","false");toggle.textContent="☰ মেনু ও নোটিশ"}return}
 const prev=e.target.closest("[data-slide-prev]");if(prev){const n=(cache.qss_homepage_content||[]).filter(x=>x.is_active&&x.content_type==="slide").length;qssSlideIndex=(qssSlideIndex-1+n)%Math.max(1,n);renderHomepageContent();return}
 const next=e.target.closest("[data-slide-next]");if(next){const n=(cache.qss_homepage_content||[]).filter(x=>x.is_active&&x.content_type==="slide").length;qssSlideIndex=(qssSlideIndex+1)%Math.max(1,n);renderHomepageContent();return}
 const dot=e.target.closest("[data-slide-index]");if(dot){qssSlideIndex=Number(dot.dataset.slideIndex);renderHomepageContent();return}
 const he=e.target.closest("[data-home-edit]");if(he){const row=(cache.qss_homepage_content||[]).find(x=>x.content_id===he.dataset.homeEdit);if(!row)return;$("home-content-id").value=row.content_id;$("home-content-type").value=row.content_type;$("home-content-title").value=row.title||"";$("home-content-body").value=row.body||"";$("home-content-media").value=row.media_url||"";$("home-content-link").value=row.link_url||"";$("home-content-value").value=row.metric_value??"";$("home-content-order").value=row.sort_order??0;$("home-content-active").checked=!!row.is_active;$("home-content-save").textContent="পরিবর্তন সংরক্ষণ";$("manage-homepage").scrollIntoView({behavior:"smooth"});return}
 const ht=e.target.closest("[data-home-toggle]");if(ht){try{await api("qss_homepage_content","PATCH","content_id=eq."+encodeURIComponent(ht.dataset.homeToggle),{is_active:ht.dataset.active==="true",updated_at:new Date().toISOString()});await loadAdmin()}catch(err){alert("অবস্থা পরিবর্তন হয়নি: "+err.message)}return}
 const hd=e.target.closest("[data-home-delete]");if(hd){if(!confirm("এই হোমপেজ কনটেন্টটি মুছে ফেলবেন?"))return;try{await api("qss_homepage_content","DELETE","content_id=eq."+encodeURIComponent(hd.dataset.homeDelete));await loadAdmin()}catch(err){alert("মুছে ফেলা যায়নি: "+err.message)}return}
});
document.addEventListener("click",e=>{const toggle=e.target.closest("[data-toggle-password]");if(!toggle)return;const input=$(toggle.dataset.togglePassword);if(!input)return;const show=input.type==="password";input.type=show?"text":"password";toggle.textContent=show?"🙈":"👁";toggle.setAttribute("aria-label",show?"পাসওয়ার্ড লুকান":"পাসওয়ার্ড দেখুন");toggle.title=show?"পাসওয়ার্ড লুকান":"পাসওয়ার্ড দেখুন"});
$("admin-login").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,btn=e.submitter||form.querySelector('button[type="submit"]'),status=$("admin-status");if(btn)btn.disabled=true;status.textContent="যাচাই হচ্ছে...";const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(SUPABASE_URL+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({email:$("admin-email").value.trim(),password:$("admin-password").value}),signal:controller.signal});const s=await r.json().catch(()=>({}));if(!r.ok||!s.access_token)throw Error(s.msg||s.message||s.error_description||"ইমেইল বা পাসওয়ার্ড সঠিক নয়");if(!await verify(s,controller.signal))throw Error("এই অ্যাকাউন্টে সক্রিয় Admin/Super Admin অনুমতি নেই");adminSession=s;localStorage.setItem("qss_admin_session",JSON.stringify(s));$("admin-password").value="";setAdmin(true);status.textContent=isSuperAdmin()?"Super Admin হিসেবে প্রবেশ করেছেন":"Admin হিসেবে প্রবেশ করেছেন";try{await loadAdmin()}catch(loadError){console.error("Admin data load failed after successful sign-in",loadError);status.textContent="লগইন সফল হয়েছে; তবে ড্যাশবোর্ডের কিছু তথ্য লোড হয়নি। পেজ রিফ্রেশ করুন।"}if(document.body.dataset.qssPage==="admin")location.replace(isSuperAdmin()?"/super_admin_hub.html":"/admin_dashboard.html")}catch(err){status.textContent=err.name==="AbortError"?"সার্ভারের উত্তর পেতে দেরি হচ্ছে। আবার চেষ্টা করুন।":err.message;adminSession=null;localStorage.removeItem("qss_admin_session");setAdmin(false)}finally{clearTimeout(timer);if(btn)btn.disabled=false}});
$("admin-logout").onclick=async()=>{const s=adminSession;adminSession=null;localStorage.removeItem("qss_admin_session");if(s)fetch(SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+s.access_token}}).catch(()=>{});setAdmin(false);if(["admin-dashboard","super-admin-hub"].includes(document.body.dataset.qssPage)){location.replace("/admin_panel.html");return}$("admin-status").textContent="লগআউট সম্পন্ন";await loadPublic()};
async function restore(){
 const page=document.body.dataset.qssPage||"home";
 const go=(url)=>{location.replace(url)};
 const clearAdmin=()=>{adminSession=null;localStorage.removeItem("qss_admin_session")};
 const clearMember=()=>{memberSession=null;localStorage.removeItem("qss_member_session")};
 const restoreAdmin=async()=>{
  let a=null;
  try{a=JSON.parse(localStorage.getItem("qss_admin_session")||"null")}catch(e){clearAdmin();return false}
  if(!a?.access_token){clearAdmin();return false}
  adminSession=a;
  let valid=false;
  try{valid=await verify(a)}catch(e){console.warn("QSS admin session verification temporarily failed:",e)}
  if(!valid){
   try{valid=await refreshAdminSession()}catch(e){console.warn("QSS admin session refresh failed:",e);return false}
  }
  if(!valid)return false;
  setAdmin(true);
  // A dashboard data/render failure must never invalidate a verified admin session.
  loadAdmin().catch(e=>console.error("QSS admin dashboard data load failed after session restore:",e));
  return true;
 };
 const restoreMember=async()=>{try{const m=JSON.parse(localStorage.getItem("qss_member_session")||"null");if(!m?.access_token)return false;memberSession=m;if(await refreshMemberSession()){await activateMember(memberSession);return true}}catch(e){}clearMember();return false};
 if(page==="admin-dashboard"||page==="admin"||page==="super-admin-hub"){
  if(await restoreAdmin()){
   if(page==="admin")go(isSuperAdmin()?"/super_admin_hub.html":"/admin_dashboard.html");
   else if(page==="admin-dashboard"&&isSuperAdmin())go("/super_admin_hub.html");
   else if(page==="super-admin-hub"&&!isSuperAdmin())go("/admin_dashboard.html");
   return;
  }
  if(page==="admin-dashboard"||page==="super-admin-hub"){go("/admin_panel.html");return}
  setAdmin(false);setMember(false);await loadPublic();return;
 }
 if(page==="user-dashboard"||page==="user"){
  if(await restoreAdmin()){go(isSuperAdmin()?"/super_admin_hub.html":"/admin_dashboard.html");return}
  if(await restoreMember()){if(page==="user")go("/user_dashboard.html");return}
  if(page==="user-dashboard"){go("/user.html");return}
  setAdmin(false);setMember(false);if(page!=="user")await loadPublic();return;
 }
 if(await restoreAdmin())return;
 if(await restoreMember())return;
 setAdmin(false);setMember(false);await loadPublic();
}
let editState=null;
function openEditor(table,row=null){const c=cfg[table];editState={table,row};$("editor-title").textContent=(row?"সম্পাদনা: ":"নতুন: ")+c.title;$("editor-fields").innerHTML=c.fields.map(f=>{const [key,label,type,required,opts]=f;let val=row?.[key]??(type==="checkbox"?false:"");let input=type==="textarea"?'<textarea name="'+key+'">'+esc(val)+'</textarea>':type==="select"?'<select name="'+key+'">'+opts.map(o=>'<option '+(o===val?'selected':'')+'>'+o+'</option>').join('')+'</select>':type==="checkbox"?'<input type="checkbox" name="'+key+'" '+(val?'checked':'')+'>':'<input type="'+(type==="url"?"url":type==="number"?"number":type==="date"?"date":type==="email"?"email":"text")+'" name="'+key+'" value="'+esc(val)+'" '+(required?'required':'')+' '+(row&&key===c.key?'readonly':'')+'>';return '<div class="field"><label>'+label+'</label>'+input+'</div>'}).join('');$("editor-modal").classList.add("open")}
function closeEditor(){$("editor-modal").classList.remove("open");editState=null}
$("editor-close").onclick=$("editor-cancel").onclick=closeEditor;
$("editor-form").addEventListener("submit",async e=>{e.preventDefault();if(!editState)return;const {table,row}=editState,c=cfg[table],body={};for(const f of c.fields){const [k,,type]=f,el=e.target.elements[k];body[k]=type==="checkbox"?el.checked:el.value===""?null:type==="number"?Number(el.value):el.value}try{if(row){await api(table,"PATCH",c.key+"=eq."+encodeURIComponent(row[c.key]),body)}else{await api(table,"POST","",body)}closeEditor();await loadAdmin()}catch(err){alert("সংরক্ষণ ব্যর্থ: "+err.message)}});
document.addEventListener("click",async e=>{
 const add=e.target.closest("[data-add]");if(add){openEditor(add.dataset.add);return}
 const ed=e.target.closest("[data-edit]");if(ed){openEditor(ed.dataset.edit,cache[ed.dataset.edit][Number(ed.dataset.index)]);return}
 const del=e.target.closest("[data-delete]");if(del){const t=del.dataset.delete,r=cache[t][Number(del.dataset.index)];if(confirm("এই তথ্যটি স্থায়ীভাবে মুছে ফেলবেন?"))try{await api(t,"DELETE",cfg[t].key+"=eq."+encodeURIComponent(r[cfg[t].key]));await loadAdmin()}catch(err){alert(err.message)}return}
 const approve=e.target.closest("[data-user-approve]");if(approve){const id=approve.dataset.userApprove;if(confirm("এই সদস্যের আবেদন অনুমোদন করবেন?"))try{await api("users","PATCH","user_id=eq."+encodeURIComponent(id),{status:"approved",is_active:true,approved_at:new Date().toISOString(),reviewed_at:new Date().toISOString(),rejection_reason:null});await loadAdmin();const approved=cache.users.find(x=>x.user_id===id);alert("সদস্য অনুমোদিত হয়েছে। সদস্য আইডি: "+(approved?.code||"তৈরি হয়নি"))}catch(err){alert("অনুমোদন ব্যর্থ: "+err.message)}return}
 const reject=e.target.closest("[data-user-reject]");if(reject){const id=reject.dataset.userReject;if(confirm("এই সদস্যের আবেদন বাতিল করবেন?"))try{await api("users","PATCH","user_id=eq."+encodeURIComponent(id),{status:"rejected",is_active:false,reviewed_at:new Date().toISOString()});await loadAdmin();alert("আবেদন বাতিল করা হয়েছে।")}catch(err){alert("বাতিল করা যায়নি: "+err.message)}return}
 const pap=e.target.closest("[data-paper-approve]");if(pap){const id=pap.dataset.paperApprove,o=cache.question_paper_orders.find(x=>x.order_id===id),file=$("paper-file-"+id)?.files?.[0];if(!file){alert("অনুমোদনের আগে PDF ফাইল নির্বাচন করুন।");return}if(file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf")){alert("শুধুমাত্র PDF ফাইল গ্রহণযোগ্য।");return}if(file.size>20*1024*1024){alert("PDF ফাইল ২০ MB-এর মধ্যে হতে হবে।");return}if(!confirm("PDF আপলোড করে অর্ডার অনুমোদন করবেন? অনুমোদনের পর স্বয়ংক্রিয়ভাবে ৮ সংখ্যার QSP কোড তৈরি হবে।"))return;pap.disabled=true;try{const path=o.order_id+".pdf";const up=await fetch(SUPABASE_URL+"/storage/v1/object/question-papers/"+encodeURIComponent(path),{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token,"Content-Type":"application/pdf","x-upsert":"true"},body:file});if(!up.ok)throw Error((await up.text()).slice(0,250));await api("question_paper_orders","PATCH","order_id=eq."+encodeURIComponent(id),{status:"approved",file_path:path,reviewed_at:new Date().toISOString(),admin_note:null});await loadAdmin();const approvedOrder=cache.question_paper_orders.find(x=>x.order_id===id);alert("PDF আপলোড হয়েছে এবং সদস্যের ড্যাশবোর্ডে অনুমোদিত হয়েছে। কিতাব কোড: "+(approvedOrder?.order_code||"তৈরি হয়নি"))}catch(err){alert("অনুমোদন ব্যর্থ: "+err.message);pap.disabled=false}return}
 const pno=e.target.closest("[data-paper-reject]");if(pno){const id=pno.dataset.paperReject;if(confirm("এই প্রশ্নপত্র অর্ডারটি বাতিল করবেন?"))try{await api("question_paper_orders","PATCH","order_id=eq."+encodeURIComponent(id),{status:"rejected",reviewed_at:new Date().toISOString()});await loadAdmin()}catch(err){alert(err.message)}return}
 const ans=e.target.closest("[data-answer]");if(ans){const id=ans.dataset.answer;try{await api("questions","PATCH","id=eq."+id,{answer:$("answer-"+id).value,status:$("qstatus-"+id).value});await loadAdmin()}catch(err){alert(err.message)}return}
 const qd=e.target.closest("[data-qdelete]");if(qd&&confirm("প্রশ্নটি মুছে ফেলবেন?")){try{await api("questions","DELETE","id=eq."+qd.dataset.qdelete);await loadAdmin()}catch(err){alert(err.message)}}
});
document.addEventListener("input",e=>{const t=e.target.dataset.search;if(!t)return;const q=qssNormalizeSearch(e.target.value);const rows=[...e.target.closest(".panel").querySelectorAll("tbody tr")];rows.forEach(r=>r.hidden=!qssNormalizeSearch(r.textContent).includes(q))});

$("save-paper-payments").addEventListener("click",async()=>{const btn=$("save-paper-payments");btn.disabled=true;$("paper-payment-save-status").textContent="সংরক্ষণ হচ্ছে...";const map={bkash:"payment_bkash",nagad:"payment_nagad",rocket:"payment_rocket",cellfin:"payment_cellfin",bank:"payment_bank"};try{for(const [id,key] of Object.entries(map)){const value=$("pay-"+id).value.trim(),found=cache.settings.find(x=>x.key===key);if(found)await api("settings","PATCH","key=eq."+encodeURIComponent(key),{value});else await api("settings","POST","",{key,value})}cache.settings=await api("settings");renderPaperPaymentHint();$("paper-payment-save-status").textContent="পেমেন্ট নির্দেশনা সংরক্ষণ হয়েছে।"}catch(err){$("paper-payment-save-status").textContent="সংরক্ষণ ব্যর্থ: "+err.message}finally{btn.disabled=false}});
$("member-register").addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;$("register-status").textContent="নিবন্ধন হচ্ছে...";try{const password=$("reg-password").value;if(password!==$("reg-confirm").value)throw Error("দুটি পাসওয়ার্ড মিলছে না");const r=await fetch(SUPABASE_URL+"/auth/v1/signup",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({email:$("reg-email").value.trim(),password,data:{full_name:$("reg-name").value.trim(),mobile:qssNormalizePhoneDigits($("reg-mobile").value)}})});const data=await r.json();if(!r.ok)throw Error(data.msg||data.message||data.error_description||"নিবন্ধন করা যায়নি");e.target.reset();if(data.access_token){fetch(SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+data.access_token}}).catch(()=>{});$("register-status").textContent="আবেদন জমা হয়েছে। ইমেইল যাচাই সম্পন্ন হলে Admin Approval-এর জন্য অপেক্ষা করুন। অনুমোদনের পর Login করতে পারবেন।"}else{$("register-status").textContent="নিবন্ধন আবেদন জমা হয়েছে। ইমেইল যাচাই সম্পন্ন করুন; এরপর Admin Approval হলে Login করতে পারবেন।"} }catch(err){$("register-status").textContent=err.message}finally{btn.disabled=false}});

$("password-recovery-form").addEventListener("submit",async e=>{e.preventDefault();let b=e.submitter;b.disabled=true;try{let r=await fetch(SUPABASE_URL+"/auth/v1/recover?redirect_to="+encodeURIComponent("https://qss-inky.vercel.app/"),{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json"},body:JSON.stringify({email:$("recovery-email").value.trim()})});let d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.msg||d.message||"ইমেইল পাঠানো যায়নি");$("recovery-status").textContent="অ্যাকাউন্ট থাকলে রিসেট লিংক পাঠানো হয়েছে। Inbox/Spam দেখুন।"}catch(x){$("recovery-status").textContent=x.message}finally{b.disabled=false}});
$("password-update-form").addEventListener("submit",async e=>{e.preventDefault();let b=e.submitter;b.disabled=true;try{let h=new URLSearchParams(location.hash.slice(1)),t=h.get("access_token");if(h.get("type")!=="recovery"||!t)throw Error("রিসেট লিংক ভুল বা মেয়াদোত্তীর্ণ।");if($("new-password").value!==$("new-password-confirm").value)throw Error("পাসওয়ার্ড দুটি মিলছে না।");let r=await fetch(SUPABASE_URL+"/auth/v1/user",{method:"PUT",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({password:$("new-password").value})}),d=await r.json();if(!r.ok)throw Error(d.msg||d.message||"পাসওয়ার্ড পরিবর্তন ব্যর্থ");$("password-update-status").textContent="পাসওয়ার্ড পরিবর্তিত হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।";history.replaceState(null,"",location.pathname+location.search);$("password-update-panel").classList.add("hidden")}catch(x){$("password-update-status").textContent=x.message}finally{b.disabled=false}});
if(new URLSearchParams(location.hash.slice(1)).get("type")==="recovery")$("password-update-panel").classList.remove("hidden");
function renderAnswerSubmissionOptions(){
 const old=$("ans-board").value,boards=(cache.paper_boards||[]).filter(x=>x.is_active).sort((a,b)=>a.sort_order-b.sort_order);
 $("ans-board").innerHTML='<option value="">বোর্ড নির্বাচন করুন</option>'+boards.map(x=>'<option value="'+esc(x.board_name)+'">'+esc(x.board_name)+'</option>').join("");
 $("ans-board").disabled=!boards.length;
 if(boards.some(x=>x.board_name===old))$("ans-board").value=old;
 updateAnswerSubmissionGenders();
}
function updateAnswerSubmissionGenders(){
 const board=$("ans-board").value,old=$("ans-gender").value;
 const rows=(cache.paper_classes||[]).filter(x=>x.board_name===board&&x.is_active);
 const genders=[...new Set(rows.map(x=>x.madrasa_gender).filter(Boolean))];
 const labels={male:"ছাত্র",female:"ছাত্রী",both:"উভয়"};
 $("ans-gender").innerHTML='<option value="">'+(board?(genders.length?"মাদরাসার ধরন নির্বাচন করুন":"এই বোর্ডে কোনো মাদরাসার ধরন পাওয়া যায়নি"):"আগে বোর্ড নির্বাচন করুন")+'</option>'+genders.map(v=>'<option value="'+esc(v)+'">'+esc(labels[v]||v)+'</option>').join("");
 $("ans-gender").disabled=!board||!genders.length;
 if(genders.includes(old))$("ans-gender").value=old;
 updateAnswerSubmissionClasses();
}
function updateAnswerSubmissionClasses(){
 const board=$("ans-board").value,gender=$("ans-gender").value,old=$("ans-class").value;
 const rows=(cache.paper_classes||[]).filter(x=>x.board_name===board&&x.madrasa_gender===gender&&x.is_active).sort((a,b)=>a.sort_order-b.sort_order);
 $("ans-class").innerHTML='<option value="">'+(rows.length?"শ্রেণী / জামাত নির্বাচন করুন":"আগে বোর্ড ও মাদরাসার ধরন নির্বাচন করুন")+'</option>'+rows.map(x=>'<option value="'+esc(x.class_name)+'">'+esc(x.class_name)+'</option>').join("");
 $("ans-class").disabled=!board||!gender||!rows.length;
 if(rows.some(x=>x.class_name===old))$("ans-class").value=old;
 updateAnswerSubmissionSubjects();
}
function updateAnswerSubmissionSubjects(){
 const board=$("ans-board").value,gender=$("ans-gender").value,cls=$("ans-class").value,old=$("ans-subject").value;
 const rows=(cache.paper_subjects||[]).filter(x=>x.board===board&&x.madrasa_gender===gender&&x.class_name===cls&&x.is_active).sort((a,b)=>a.subject_name.localeCompare(b.subject_name,"bn"));
 $("ans-subject").innerHTML='<option value="">'+(rows.length?"বিষয় / কিতাব নির্বাচন করুন":"আগে শ্রেণি / জামাত নির্বাচন করুন")+'</option>'+rows.map(x=>'<option value="'+esc(x.subject_name)+'">'+esc(x.subject_name)+' • '+esc(x.book_code||"কোড তৈরি হচ্ছে")+'</option>').join("");
 $("ans-subject").disabled=!board||!gender||!cls||!rows.length;
 if(rows.some(x=>x.subject_name===old))$("ans-subject").value=old;
 syncAnswerSubmissionGate();
}
const QSS_ANSWER_TAGS=new Set(["B","STRONG","I","EM","U","S","P","BR","DIV","UL","OL","LI","TABLE","THEAD","TBODY","TR","TH","TD","BLOCKQUOTE","SUB","SUP"]);
function qssCleanAnswerHtml(input){
 const doc=new DOMParser().parseFromString(String(input||""),"text/html");
 const clean=node=>{[...node.childNodes].forEach(child=>{if(child.nodeType===Node.TEXT_NODE)return;if(child.nodeType!==Node.ELEMENT_NODE){child.remove();return}if(!QSS_ANSWER_TAGS.has(child.tagName)){clean(child);child.replaceWith(...child.childNodes);return}const align=child.getAttribute("style")||"";[...child.attributes].forEach(a=>child.removeAttribute(a.name));if(/text-align\\s*:\\s*(left|right|center|justify)/i.test(align))child.setAttribute("style",align.match(/text-align\\s*:\\s*(left|right|center|justify)/i)[0]);clean(child)})};
 clean(doc.body);return doc.body.innerHTML;
}
function qssAnswerEditor(item){
 const editor=item.querySelector(".ans-rich-editor"),hidden=item.querySelector(".ans-text");
 return qssCleanAnswerHtml(editor?.innerHTML||hidden?.value||"");
}
function qssSetAnswerEditor(item,value){
 const editor=item.querySelector(".ans-rich-editor"),hidden=item.querySelector(".ans-text");
 const raw=String(value||"");if(editor)editor.innerHTML=qssCleanAnswerHtml(raw);if(hidden)hidden.value=raw;
}
function qssAnswerEditorHasText(item){const editor=item.querySelector(".ans-rich-editor");return !!(editor?.innerText||item.querySelector(".ans-text")?.value||"").trim()}
function qssInitAnswerEditor(item){
 const editor=item.querySelector(".ans-rich-editor");if(!editor)return;
 editor.addEventListener("input",()=>{item.querySelector(".ans-text").value=qssAnswerEditor(item);qssRenderAnswerLivePreview()});
 editor.addEventListener("paste",e=>{e.preventDefault();const text=(e.clipboardData||window.clipboardData).getData("text/plain");document.execCommand("insertText",false,text)});
 item.querySelectorAll("[data-answer-format]").forEach(btn=>btn.addEventListener("click",()=>{editor.focus();const cmd=btn.dataset.answerFormat;if(cmd==="table"){document.execCommand("insertHTML",false,'<table><tbody><tr><td>লেখা</td><td>লেখা</td></tr><tr><td>লেখা</td><td>লেখা</td></tr></tbody></table><p><br></p>')}else document.execCommand(cmd,false,null);item.querySelector(".ans-text").value=qssAnswerEditor(item);qssRenderAnswerLivePreview()}));
}
function qssAnswerItemMarkup(item={},withRemove=true){
 const type=$("ans-type")?.value||"",qno=String(item.question_number??"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d));
 const qnoOptions=Array.from({length:14},(_,i)=>String(i+1)).map(v=>'<option value="'+v+'" '+(qno===v?'selected':'')+'>'+Number(v).toLocaleString("bn-BD")+'</option>').join("");
 const bengali=["ক","খ","গ","ঘ","ঙ","চ","ছ","জ","ঝ","ঞ","ট","ঠ","ড","ঢ","ণ"],arabic=["الف","ب","ج","د","ه","و","ز","ح","ط","ي"],parts=type==="arabic"?arabic:bengali,part=String(item.question_juz||"");
 const partOptions=parts.map(v=>'<option value="'+v+'" '+(part===v?'selected':'')+'>('+v+')</option>').join("");
 const d=document.createElement("div");d.className="question ans-item";
 d.innerHTML='<div class="form-row ans-meta-row"><div class="field"><label>প্রশ্ন নম্বর *</label><select class="ans-qno" required><option value="">নম্বর নির্বাচন</option>'+qnoOptions+'</select></div><div class="field"><label>প্রশ্নের জুয *</label><select class="ans-juz" required><option value="">জুয নির্বাচন</option>'+partOptions+'</select></div></div><div class="field ans-question-field"><label>প্রশ্ন লিখুন *</label><textarea class="ans-question" rows="3" required placeholder="নির্বাচিত প্রশ্ন নম্বর ও জুযের প্রশ্নটি এখানে লিখুন..."></textarea><small class="sub">প্রশ্ন নম্বর ও জুয নির্বাচন করার পর এই ঘরটি চালু হবে। প্রশ্ন লিখলে নিচে উত্তর লেখার সুবিধা চালু হবে।</small></div><div class="field ans-answer-field"><label>উত্তর লিখুন *</label><div class="qss-answer-toolbar" role="toolbar" aria-label="উত্তর সাজানোর টুলবার"><button type="button" data-answer-format="bold" title="বোল্ড"><b>B</b></button><button type="button" data-answer-format="italic" title="ইটালিক"><i>I</i></button><button type="button" data-answer-format="underline" title="আন্ডারলাইন"><u>U</u></button><span></span><button type="button" data-answer-format="justifyLeft" title="বামে">⇤</button><button type="button" data-answer-format="justifyCenter" title="মাঝে">☷</button><button type="button" data-answer-format="justifyRight" title="ডানে">⇥</button><button type="button" data-answer-format="justifyFull" title="জাস্টিফাই">☰</button><span></span><button type="button" data-answer-format="table" title="২×২ টেবিল যোগ করুন">▦ টেবিল</button></div><div class="ans-rich-editor" contenteditable="false" role="textbox" aria-multiline="true" dir="ltr"></div><textarea class="ans-text" tabindex="-1" aria-hidden="true"></textarea><small class="sub ans-answer-hint">প্রশ্ন লিখলে উত্তর লেখার অপশন চালু হবে।</small></div><div class="field ans-reference-field"><label>রেফারেন্স কিতাবের পৃষ্ঠা</label><input class="ans-page"></div>'+(withRemove?'<button type="button" class="btn btn-danger btn-small" data-remove-answer-item>বাদ দিন</button>':"");
 d.querySelector(".ans-page").value=item.reference_page||"";
 d.querySelector(".ans-question").value=item.question||"";
 const rtl=type==="arabic",editor=d.querySelector(".ans-rich-editor");editor.dir=rtl?"rtl":"ltr";editor.style.textAlign="justify";qssSetAnswerEditor(d,item.answer||"");qssInitAnswerEditor(d);qssSyncAnswerItem(d);
 d.querySelector(".ans-question").addEventListener("input",()=>{qssSyncAnswerItem(d);qssRenderAnswerLivePreview()});
 d.querySelector(".ans-qno").addEventListener("change",()=>{qssSyncAnswerItem(d);qssRenderAnswerLivePreview()});
 d.querySelector(".ans-juz").addEventListener("change",()=>{qssSyncAnswerItem(d);qssRenderAnswerLivePreview()});
 return d;
}
function qssSyncAnswerItem(item){
 const qno=item.querySelector(".ans-qno"),juz=item.querySelector(".ans-juz"),question=item.querySelector(".ans-question"),editor=item.querySelector(".ans-rich-editor");
 const keyReady=!!(qno?.value&&juz?.value),questionReady=!!question?.value.trim();
 if(question)question.disabled=!keyReady;
 if(editor){editor.contentEditable=keyReady&&questionReady?"true":"false";editor.setAttribute("aria-disabled",String(!(keyReady&&questionReady)))}
 item.querySelectorAll("[data-answer-format]").forEach(b=>b.disabled=!(keyReady&&questionReady));
 const hint=item.querySelector(".ans-answer-hint");if(hint)hint.textContent=!keyReady?"প্রথমে প্রশ্ন নম্বর ও জুয নির্বাচন করুন।":!questionReady?"প্রশ্ন লিখলে উত্তর লেখার অপশন চালু হবে।":"এখন প্রশ্নের উত্তর লিখুন।";
}
function qssRenderAnswerLivePreview(){
 const wrap=$("ans-live-preview"),page=$("ans-live-preview-page");if(!wrap||!page)return;
 const active=$("ans-mode")?.value==="typed";wrap.hidden=!active;if(!active)return;
 const type=$("ans-type")?.value||"",rtl=type==="arabic",year=$("ans-year")?.value||"—",board=$("ans-board")?.selectedOptions?.[0]?.textContent||"—",cls=$("ans-class")?.selectedOptions?.[0]?.textContent||"—",subject=$("ans-subject")?.selectedOptions?.[0]?.textContent||"—";
 const items=[...document.querySelectorAll("#ans-items .ans-item")].map((el,index)=>({number:el.querySelector(".ans-qno")?.value||"",juz:el.querySelector(".ans-juz")?.value||"",question:el.querySelector(".ans-question")?.value||"",answer:qssAnswerEditor(el),reference:el.querySelector(".ans-page")?.value||""})).filter(x=>x.number||x.juz||x.answer.trim()||x.reference.trim());
 const bn=n=>String(n).replace(/[0-9]/g,d=>"০১২৩৪৫৬৭৮৯"[Number(d)]);
 page.style.direction=rtl?"rtl":"ltr";page.style.textAlign=rtl?"right":"left";
 page.innerHTML='<div style="text-align:center;border-bottom:1px solid #d9dee8;padding-bottom:12px;margin-bottom:16px"><h3 style="margin:0 0 8px;color:#172033">QSS উত্তরপত্র</h3><div style="font-size:13px;color:#475569">'+esc(year)+' • '+esc(board)+' • '+esc(cls)+'</div><strong style="display:block;margin-top:6px">'+esc(subject)+'</strong></div>'+(items.length?items.map(x=>'<article style="margin:0 0 18px;white-space:pre-wrap;line-height:1.5"><strong>'+ (x.number?'প্রশ্ন '+bn(x.number):'প্রশ্ন')+(x.juz?' • ('+esc(x.juz)+')':'')+'</strong><div class="qss-preview-question" style="margin-top:7px;line-height:1.5">'+esc(x.question||"")+'</div><div style="margin-top:7px;line-height:1.5;text-align:justify;text-justify:inter-word">'+(x.answer.trim()?qssCleanAnswerHtml(x.answer):'<span style="color:#94a3b8">উত্তর লিখুন…</span>')+'</div>'+(x.reference?'<div style="font-size:12px;color:#64748b;margin-top:6px">রেফারেন্স কিতাবের পৃষ্ঠা: '+esc(x.reference)+'</div>':'')+'</article>').join(""):'<div style="color:#94a3b8;text-align:center;padding:30px">প্রশ্ন নম্বর নির্বাচন করে উত্তর লিখলে এখানে দেখা যাবে।</div>')+'<div style="border-top:1px solid #e2e8f0;padding-top:10px;margin-top:20px;text-align:center;font-size:11px;color:#64748b">এটি জমা দেওয়ার আগের প্রিভিউ; চূড়ান্ত PDF-এর পৃষ্ঠা বিন্যাস ভিন্ন হতে পারে।</div>';
}
function qssRefreshAnswerItemControls(){
 const type=$("ans-type")?.value||"",bengali=["ক","খ","গ","ঘ","ঙ","চ","ছ","জ","ঝ","ঞ","ট","ঠ","ড","ঢ","ণ"],arabic=["الف","ب","ج","د","ه","و","ز","ح","ط","ي"],parts=type==="arabic"?arabic:bengali;
 document.querySelectorAll(".ans-item").forEach(item=>{
  const qno=item.querySelector(".ans-qno"),oldQno=qno?.value||"";if(qno){qno.innerHTML='<option value="">নম্বর নির্বাচন</option>'+Array.from({length:14},(_,i)=>String(i+1)).map(v=>'<option value="'+v+'">'+Number(v).toLocaleString("bn-BD")+'</option>').join("");if(oldQno)qno.value=oldQno;}
  const juz=item.querySelector(".ans-juz"),old=juz?.value||"";
  if(juz){juz.innerHTML='<option value="">জুয নির্বাচন</option>'+parts.map(v=>'<option value="'+v+'">('+v+')</option>').join("");if(parts.includes(old))juz.value=old;}
  const answer=item.querySelector(".ans-rich-editor"),rtl=type==="arabic";
  if(answer){answer.dir=rtl?"rtl":"ltr";answer.style.textAlign="justify";}qssSyncAnswerItem(item);
 });
}
function syncAnswerSubmissionGate(){const ready=[$("ans-year").value.trim(),$("ans-gender").value,$("ans-board").value,$("ans-class").value,$("ans-subject").value,$("ans-type").value].every(Boolean),mode=$("ans-mode");if(!ready){mode.value="";mode.disabled=true;$("ans-mode-hint").textContent="সন, শ্রেণী, কিতাব/বিষয় এবং উত্তরের ভাষা পূরণ করলে জমার পদ্ধতি চালু হবে।";$("ans-file-fields").classList.add("hidden");$("ans-typed-fields").classList.add("hidden");$("ans-pdf").disabled=$("ans-source").disabled=true;document.querySelectorAll(".ans-item input,.ans-item select,.ans-item textarea,.ans-rich-editor").forEach(x=>{x.disabled=true;if(x.classList.contains("ans-rich-editor"))x.contentEditable="false"});return}mode.disabled=false;$("ans-mode-hint").textContent="এখন জমা দেওয়ার পদ্ধতি নির্বাচন করুন।";syncAnswerSubmissionMode()}function syncAnswerSubmissionMode(){let mode=$("ans-mode").value,t=mode==="typed",f=mode==="files";$("ans-file-fields").classList.toggle("hidden",!f);$("ans-typed-fields").classList.toggle("hidden",!t);$("ans-pdf").required=$("ans-source").required=f;$("ans-pdf").disabled=$("ans-source").disabled=!f;document.querySelectorAll(".ans-item input,.ans-item select,.ans-item textarea,.ans-rich-editor").forEach(x=>{x.required=t&&(x.classList.contains("ans-qno")||x.classList.contains("ans-juz")||x.classList.contains("ans-question"));x.disabled=!t;if(x.classList.contains("ans-rich-editor"))x.contentEditable=t?"true":"false"});document.querySelectorAll(".ans-item").forEach(qssSyncAnswerItem)}$("ans-mode").addEventListener("change",syncAnswerSubmissionMode);$("ans-board").addEventListener("change",()=>{$("ans-gender").value="";$("ans-class").value="";$("ans-subject").value="";updateAnswerSubmissionGenders()});$("ans-gender").addEventListener("change",()=>{$("ans-class").value="";$("ans-subject").value="";updateAnswerSubmissionClasses()});$("ans-class").addEventListener("change",()=>{$("ans-subject").value="";updateAnswerSubmissionSubjects()});$("ans-subject").addEventListener("change",syncAnswerSubmissionGate);$("ans-year").addEventListener("change",syncAnswerSubmissionGate);$("ans-type").addEventListener("change",()=>{syncAnswerSubmissionGate();qssRefreshAnswerItemControls();qssRenderAnswerLivePreview()});qssRefreshAnswerItemControls();if(!$("ans-items").querySelector(".ans-item"))$("ans-items").appendChild(qssAnswerItemMarkup());syncAnswerSubmissionGate();qssRenderAnswerLivePreview();
async function checkAnswerSubmissionMatch(juz="",quiet=false){
 const out=$("ans-match-status");if(!$("ans-year").value.trim()||!$("ans-subject").value.trim()||$("ans-mode").value!=="typed"){if(!quiet)out.textContent="";return {full_uploaded:false,juz_exists:false}}
 try{
  const r=await fetch(SUPABASE_URL+"/rest/v1/rpc/check_answer_submission_match",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({p_exam_year:$("ans-year").value.trim(),p_subject_name:$("ans-subject").value.trim(),p_juz:juz||null})});
  const d=await r.json();if(!r.ok)throw Error(d.message||"যাচাই করা যায়নি");
  if(!quiet){if(d.full_uploaded){out.textContent="এই সন ও কিতাবের পূর্ণাঙ্গ উত্তরপত্র ইতিমধ্যে আপলোড করা হয়েছে। এটি সম্পন্ন হয়েছে—আপনি অন্য বিষয়ের উত্তর লিখতে পারেন।";out.style.color="#b33232"}
  else if(d.juz_exists){out.textContent="এই সন, কিতাব ও জুয-এর উত্তর ইতিমধ্যে তৈরি/জমা আছে। আপনি ভিন্ন প্রশ্নের উত্তর দিতে পারেন।";out.style.color="#956600"}
  else{out.textContent="এই সন, কিতাব ও জুয-এর সঙ্গে মিলে এমন উত্তর পাওয়া যায়নি।";out.style.color="var(--green)"}}
  return d;
 }catch(e){if(!quiet){out.textContent="ম্যাচ যাচাই করা যায়নি: "+e.message;out.style.color="#b33232"}return {full_uploaded:false,juz_exists:false,error:true}}
}
$("ans-mode").addEventListener("change",()=>{syncAnswerSubmissionMode();qssRenderAnswerLivePreview();if($("ans-mode").value==="typed")checkAnswerSubmissionMatch()});
["ans-year","ans-subject"].forEach(id=>$(id).addEventListener("change",()=>{if($("ans-mode").value==="typed")checkAnswerSubmissionMatch()}));
$("ans-items").addEventListener("change",e=>{if(e.target.classList.contains("ans-juz"))checkAnswerSubmissionMatch(e.target.value.trim());qssRenderAnswerLivePreview()});
$("ans-items").addEventListener("input",qssRenderAnswerLivePreview);
$("ans-items").addEventListener("blur",e=>{if(e.target.classList.contains("ans-juz"))checkAnswerSubmissionMatch(e.target.value.trim())},true);
$("ans-add").addEventListener("click",()=>{$("ans-items").appendChild(qssAnswerItemMarkup());syncAnswerSubmissionMode();qssRenderAnswerLivePreview()});
// Member table search, sorting and pagination
let qssTableSequence=0;
function qssUpdateTable(table){
 const body=table&&table.tBodies[0],tools=table&&table.parentElement.querySelector('[data-qss-table-controls]');if(!body||!tools)return;
 const term=qssNormalizeSearch(tools.querySelector('[data-qss-table-search]').value||''),size=Number(tools.querySelector('[data-qss-table-size]').value||10),rows=[...body.rows];
 const matched=rows.filter(r=>!term||qssNormalizeSearch(r.innerText).includes(term)),idx=Number(table.dataset.qssSortIndex||-1),dir=table.dataset.qssSortDirection||'asc';
 if(idx>=0){const c=new Intl.Collator('bn',{numeric:true,sensitivity:'base'});matched.sort((a,b)=>c.compare(a.cells[idx]?.innerText||'',b.cells[idx]?.innerText||'')*(dir==='asc'?1:-1))}
 const pages=Math.max(1,Math.ceil(matched.length/size)),page=Math.max(1,Math.min(Number(table.dataset.qssPage||1),pages)),start=(page-1)*size;table.dataset.qssPage=String(page);
 rows.forEach(r=>r.hidden=true);matched.slice(start,start+size).forEach(r=>r.hidden=false);
 tools.querySelector('[data-qss-table-info]').textContent=matched.length?(String(start+1)+'–'+String(Math.min(start+size,matched.length))+' / '+matched.length+'টি'):'কোনো ফলাফল নেই';
 tools.querySelector('[data-qss-page-label]').textContent=page+' / '+pages;tools.querySelector('[data-qss-page=prev]').disabled=page<=1;tools.querySelector('[data-qss-page=next]').disabled=page>=pages;
}
function qssEnhanceTables(root){
 const scope=typeof root==='string'?$(root):root||document;if(!scope)return;
 scope.querySelectorAll('table.qss-volume-table').forEach(table=>{const body=table.tBodies[0],wrap=table.parentElement;if(!body||!wrap)return;wrap.querySelector('[data-qss-table-controls]')?.remove();table.classList.add('qss-enhanced');table.dataset.qssPage='1';table.dataset.qssTableId='qss-table-'+(++qssTableSequence);
 [...(table.tHead?.rows?.[0]?.cells||[])].forEach((th,i)=>{th.dataset.qssSortIndex=String(i);th.title='সাজাতে ক্লিক করুন';th.classList.add('qss-sortable-head')});
 const tools=document.createElement('div');tools.className='qss-table-tools';tools.setAttribute('data-qss-table-controls','');tools.innerHTML='<input type="search" data-qss-table-search placeholder="এই টেবিলে খুঁজুন..." aria-label="টেবিলে অনুসন্ধান"><label>প্রতি পৃষ্ঠা <select data-qss-table-size><option value="10">১০</option><option value="20">২০</option><option value="50">৫০</option></select></label><span data-qss-table-info class="sub"></span><div class="qss-table-pages"><button type="button" class="btn btn-soft btn-small" data-qss-page="prev" disabled>আগের</button><span data-qss-page-label>1 / 1</span><button type="button" class="btn btn-soft btn-small" data-qss-page="next" disabled>পরের</button></div>';wrap.insertBefore(tools,table);qssUpdateTable(table);
 });
}
document.addEventListener('input',e=>{if(e.target.matches('[data-qss-table-search]')){const t=e.target.closest('[data-qss-table-controls]')?.nextElementSibling;if(t?.matches('table.qss-enhanced')){t.dataset.qssPage='1';qssUpdateTable(t)}}});
document.addEventListener('change',e=>{if(e.target.matches('[data-qss-table-size]')){const t=e.target.closest('[data-qss-table-controls]')?.nextElementSibling;if(t?.matches('table.qss-enhanced')){t.dataset.qssPage='1';qssUpdateTable(t)}}});
document.addEventListener('click',e=>{const p=e.target.closest('[data-qss-page]');if(p){const t=p.closest('[data-qss-table-controls]')?.nextElementSibling;if(t?.matches('table.qss-enhanced')){t.dataset.qssPage=String(Math.max(1,Number(t.dataset.qssPage||1)+(p.dataset.qssPage==='next'?1:-1)));qssUpdateTable(t)}return}const h=e.target.closest('th[data-qss-sort-index]');if(h){const t=h.closest('table.qss-enhanced');if(!t)return;const i=h.dataset.qssSortIndex;t.dataset.qssSortDirection=t.dataset.qssSortIndex===i&&t.dataset.qssSortDirection==='asc'?'desc':'asc';t.dataset.qssSortIndex=i;t.dataset.qssPage='1';qssUpdateTable(t)}});
function renderMyAnswerSubmissions(){
 const el=$("my-answer-submissions");if(!el)return;
 const rows=cache.answer_submissions||[];
 el.innerHTML=rows.length?'<div class="qss-volume-table-wrap"><table class="qss-volume-table"><thead><tr><th>তারিখ</th><th>QSP কোড</th><th>সন</th><th>বোর্ড</th><th>জামাত</th><th>কিতাব</th><th>পদ্ধতি</th><th>অবস্থা / কাজ</th></tr></thead><tbody>'+rows.map(s=>'<tr><td>'+(s.created_at?new Date(s.created_at).toLocaleDateString("bn-BD"):"—")+'</td><td>'+(s.answer_code?'<b>'+esc(s.answer_code)+'</b>':(s.status==="rejected"?"কোড তৈরি হয়নি":"অনুমোদনের পর"))+'</td><td>'+esc(s.exam_year||"—")+'</td><td>'+esc(s.board_name||"—")+'</td><td>'+esc(s.class_name||"—")+'</td><td>'+esc(s.subject_name||"—")+'</td><td>'+(s.submission_mode==="files"?"PDF/ফাইল":"অনলাইন উত্তর")+'</td><td>'+(s.status==="draft"?'<span class="qss-status-pill neutral">অসম্পূর্ণ খসড়া</span><br><button type="button" class="btn btn-primary btn-small" data-as-resume="'+s.submission_id+'">আগের খসড়া খুলুন</button>':'<span class="qss-status-pill '+(s.status==="approved"?"published":s.status==="rejected"?"unpublished":"neutral")+'">'+(s.status==="approved"?"অনুমোদিত":s.status==="rejected"?"বাতিল":"যাচাইাধীন")+'</span>')+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">এখনো কোনো উত্তরপত্র জমা দেননি।</div>';
 qssEnhanceTables(el);
}

document.addEventListener("click",async e=>{
 const resume=e.target.closest("[data-as-resume]");if(!resume)return;
 try{
  const draft=(await api("answer_submissions","GET","select=*&submission_id=eq."+resume.dataset.asResume+"&user_id=eq."+memberSession.user.id+"&status=eq.draft&limit=1"))[0];
  if(!draft)throw Error("খসড়াটি পাওয়া যায়নি।");
  $("ans-year").value=draft.exam_year||"";
  $("ans-board").value=draft.board_name||"";updateAnswerSubmissionGenders();
  $("ans-gender").value=draft.madrasa_gender||"";updateAnswerSubmissionClasses();
  $("ans-class").value=draft.class_name||"";updateAnswerSubmissionSubjects();
  $("ans-subject").value=draft.subject_name||"";$("ans-type").value=draft.answer_type||"";
  $("ans-coverage").value=draft.coverage_type||"";syncAnswerSubmissionGate();
  $("ans-mode").value="typed";syncAnswerSubmissionMode();
  const items=await api("answer_submission_items","GET","select=*&submission_id=eq."+draft.submission_id+"&order=sort_order.asc");
  $("ans-items").innerHTML="";
  (items.length?items:[{}]).forEach(item=>{
   const d=qssAnswerItemMarkup(item);$("ans-items").appendChild(d);
  });
  window.qssActiveAnswerDraftId=draft.submission_id;qssRenderAnswerLivePreview();$("ans-status").textContent="আগের খসড়া খুলেছে। কাজ চালিয়ে গিয়ে নিয়মিত খসড়া সংরক্ষণ করুন।";
  $("answer-submission-area").scrollIntoView({behavior:"smooth",block:"start"});
 }catch(err){alert("খসড়া খোলা যায়নি: "+err.message)}
});
document.addEventListener("click",e=>{if(e.target.closest("[data-remove-answer-item]")){e.target.closest(".ans-item")?.remove();qssRenderAnswerLivePreview()}});
function answerPayKey(m){return ({bKash:"payment_bkash",Nagad:"payment_nagad",Rocket:"payment_rocket",CellFin:"payment_cellfin",Bank:"payment_bank"})[m]||""}
async 
function renderMemberDemandFormOptions(){
 const board=$("demand-board"),gender=$("demand-gender"),klass=$("demand-class"),subject=$("demand-subject");if(!board||!gender||!klass||!subject)return;
 const fill=(el,label,values)=>{el.innerHTML='<option value="">'+label+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join("");};
 fill(board,"বোর্ড নির্বাচন করুন",[...new Set((cache.paper_boards||[]).map(x=>x.board_name).filter(Boolean))]);
 const renderClasses=()=>{const names=[...new Set((cache.paper_classes||[]).filter(x=>x.is_active!==false&&x.board_name===board.value&&x.madrasa_gender===gender.value).map(x=>x.class_name))];fill(klass,"জামাত নির্বাচন করুন",names);klass.disabled=!board.value||!gender.value;fill(subject,"আগে জামাত নির্বাচন করুন",[]);subject.disabled=true;};
 const renderSubjects=()=>{const names=[...new Set((cache.paper_subjects||[]).filter(x=>x.is_active!==false&&x.board===board.value&&x.madrasa_gender===gender.value&&x.class_name===klass.value).map(x=>x.subject_name))];fill(subject,"বিষয় নির্বাচন করুন",names);subject.disabled=!klass.value||!names.length;};
 if(!board.dataset.demandBound){board.addEventListener("change",renderClasses);gender.addEventListener("change",renderClasses);klass.addEventListener("change",renderSubjects);board.dataset.demandBound="1";}
}
function demandStatusLabel(s){return ({submitted:"আবেদন জমা হয়েছে",reviewing:"যাচাই চলছে",preparing:"প্রস্তুত করা হচ্ছে",uploaded:"উত্তরপত্র আপলোড হয়েছে",payment_pending:"পেমেন্টের অপেক্ষায়",completed:"সম্পন্ন",rejected:"বাতিল"})[s]||s||"—"}
function renderMemberDemands(){
 const host=$("member-demand-list");if(!host)return;const rows=cache.qss_member_demands||[];
 host.innerHTML=rows.length?rows.map(d=>{const linked=d.listing_id?'<button type="button" class="btn btn-primary btn-small" data-answer-buy="'+esc(d.listing_id)+'">মূল্য পরিশোধ / PDF সংগ্রহ</button>':"";return '<article class="paper-order-card"><h4>'+esc(d.subject_name)+' • '+esc(d.exam_year)+'</h4><p>'+esc(d.board_name)+' • '+esc(({male:"ছাত্র",female:"ছাত্রী",both:"উভয়"})[d.madrasa_gender]||d.madrasa_gender)+' • '+esc(d.class_name)+(d.juz?' • '+esc(d.juz):"")+'</p><p><b>আবেদন নম্বর:</b> '+esc(d.demand_id.slice(0,8).toUpperCase())+'　<b>অবস্থা:</b> '+esc(demandStatusLabel(d.status))+'</p>'+(d.price!==null&&d.price!==undefined?'<p>নির্ধারিত মূল্য: ৳'+Number(d.price).toLocaleString("bn-BD")+'</p>':"")+(d.admin_note?'<p class="notice">'+esc(d.admin_note)+'</p>':"")+linked+'</article>'}).join(""):'<div class="empty">এখনো কোনো চাহিদা জমা দেননি।</div>';
}
function renderAdminMemberDemands(){
 const host=$("admin-member-demands");if(!host)return;if(!hasAdminPermission("sales")){host.innerHTML='<div class="empty">এই বিভাগের অনুমতি নেই।</div>';return;}
 const rows=cache.qss_member_demands||[],listings=(cache.answer_marketplace_listings||[]).filter(x=>x.status==="approved"),matchKey=d=>[d.exam_year,d.board_name,d.madrasa_gender,d.class_name,d.subject_name].map(x=>String(x||"").trim().toLowerCase()).join("|"),demandCounts=rows.reduce((m,d)=>(m[matchKey(d)]=(m[matchKey(d)]||0)+1,m),{});
 if(!rows.length){host.innerHTML='<div class="empty">কোনো সদস্য চাহিদা জমা দেননি।</div>';return}
 host.innerHTML='<div class="table-wrap"><table class="admin-order-table"><thead><tr><th>সদস্য ও চাহিদা</th><th>অবস্থা</th><th>প্রস্তুত উত্তরপত্র সংযুক্তি</th><th>মূল্য</th><th>এডমিন মন্তব্য</th><th>সংরক্ষণ</th></tr></thead><tbody>'+rows.map(d=>{const user=d.users||cache.users.find(x=>x.user_id===d.user_id)||{};return '<tr data-demand-row="'+esc(d.demand_id)+'"><td><b>'+esc(user.name||"সদস্য")+'</b><br>'+esc(user.member_code||"—")+' • '+esc(user.mobile||"—")+'<hr><b>'+esc(d.subject_name)+'</b><br>'+esc(d.exam_year)+' • '+esc(d.board_name)+' • '+esc(d.class_name)+' • '+esc(d.madrasa_gender)+' • একই চাহিদা: '+Number(demandCounts[matchKey(d)]||1).toLocaleString("bn-BD")+' জন'+(d.juz?'<br>জুয: '+esc(d.juz):"")+(d.details?'<p>'+esc(d.details)+'</p>':"")+'<small>'+new Date(d.created_at).toLocaleString("bn-BD")+'</small></td><td><select data-demand-status>'+["submitted","reviewing","preparing","uploaded","payment_pending","completed","rejected"].map(s=>'<option value="'+s+'" '+(d.status===s?"selected":"")+'>'+demandStatusLabel(s)+'</option>').join("")+'</select></td><td><select data-demand-listing><option value="">— উত্তরপত্র সংযুক্ত নয় —</option>'+listings.map(l=>{const s=l.answer_submissions||{};return '<option value="'+esc(l.listing_id)+'" '+(d.listing_id===l.listing_id?"selected":"")+'>'+esc(s.subject_name||"উত্তরপত্র")+' • '+esc(s.exam_year||"")+' • ৳'+Number(l.price||0).toLocaleString("bn-BD")+'</option>'}).join("")+'</select><small>নতুন PDF হলে আগে “তৈরি উত্তরপত্র বিক্রয়” বিভাগে আপলোড ও অনুমোদন করুন।</small></td><td><input data-demand-price type="number" min="0" step="0.01" value="'+(d.price??"")+'" placeholder="৳"></td><td><textarea data-demand-note rows="2">'+esc(d.admin_note||"")+'</textarea></td><td><button type="button" class="btn btn-primary btn-small" data-demand-save="'+esc(d.demand_id)+'">সংরক্ষণ</button></td></tr>'}).join("")+'</tbody></table></div>';
}
$("member-demand-form")?.addEventListener("submit",async e=>{
 e.preventDefault();const btn=e.submitter||e.target.querySelector('[type="submit"]'),status=$("demand-form-status");if(!memberSession?.user?.id){status.textContent="আবেদন করতে সদস্য হিসেবে লগইন করুন।";return}
 const payload={user_id:memberSession.user.id,exam_year:$("demand-year").value.trim(),board_name:$("demand-board").value,madrasa_gender:$("demand-gender").value,class_name:$("demand-class").value,subject_name:$("demand-subject").value,juz:$("demand-juz").value.trim()||null,details:$("demand-details").value.trim()||null,status:"submitted"};
 const duplicate=(cache.qss_member_demands||[]).find(d=>d.exam_year===payload.exam_year&&d.board_name===payload.board_name&&d.madrasa_gender===payload.madrasa_gender&&d.class_name===payload.class_name&&d.subject_name===payload.subject_name&&d.status!=="rejected");if(duplicate&&!confirm("আপনি একই উত্তরপত্রের জন্য আগে আবেদন করেছেন (আবেদন নম্বর "+duplicate.demand_id.slice(0,8).toUpperCase()+")। নতুন আবেদনটি জমা দেবেন?"))return;
 btn.disabled=true;status.textContent="আবেদন জমা হচ্ছে…";
 try{await api("qss_member_demands","POST","",payload);e.target.reset();renderMemberDemandFormOptions();qssMemberPanelLoads.delete("member-demands");await loadMemberPanelData("#member-demands");status.textContent="আপনার চাহিদা সফলভাবে জমা হয়েছে। আবেদনটি এডমিন প্যানেলে পাঠানো হয়েছে।"}catch(err){status.textContent="আবেদন জমা হয়নি: "+err.message}finally{btn.disabled=false}
});
$("admin-member-demands")?.addEventListener("change",e=>{const sel=e.target.closest("[data-demand-listing]");if(!sel)return;const row=sel.closest("[data-demand-row]"),listing=(cache.answer_marketplace_listings||[]).find(x=>x.listing_id===sel.value);if(row&&listing)row.querySelector("[data-demand-price]").value=Number(listing.price||0)});
$("admin-member-demands")?.addEventListener("click",async e=>{
 const btn=e.target.closest("[data-demand-save]");if(!btn)return;const row=btn.closest("[data-demand-row]");if(!row)return;btn.disabled=true;
 try{const priceRaw=row.querySelector("[data-demand-price]").value.trim(),listingId=row.querySelector("[data-demand-listing]").value,status=row.querySelector("[data-demand-status]").value,price=priceRaw===""?null:Number(priceRaw);if(priceRaw!==""&&(!Number.isFinite(price)||price<0))throw Error("সঠিক মূল্য দিন।");if(["uploaded","payment_pending","completed"].includes(status)&&!listingId)throw Error("এই অবস্থার জন্য আগে অনুমোদিত উত্তরপত্র সংযুক্ত করুন।");const linkedListing=(cache.answer_marketplace_listings||[]).find(x=>x.listing_id===listingId);if(listingId&&linkedListing){price=Number(linkedListing.price||0);if(price<=0)throw Error("চাহিদার জন্য পেইড উত্তরপত্র সংযুক্ত করুন; ফ্রি তালিকা ব্যবহার করা যাবে না।");}await api("qss_member_demands","PATCH","demand_id=eq."+encodeURIComponent(btn.dataset.demandSave),{status,listing_id:listingId||null,price,admin_note:row.querySelector("[data-demand-note]").value.trim()||null,updated_at:new Date().toISOString(),...(status==="reviewing"?{reviewed_at:new Date().toISOString()}:{}),...(status==="completed"?{completed_at:new Date().toISOString()}:{})});qssMemberPanelLoads.delete("member-demands");await loadAdmin();}catch(err){alert("চাহিদা সংরক্ষণ হয়নি: "+err.message)}finally{btn.disabled=false}
});

function renderAnswerMarketplaceListings(){
 const host=$("answer-purchase-listings"),market=$("marketplace-listings"),filterHost=$("answer-purchase-filters");
 const all=(cache.answer_marketplace_listings||[]).filter(l=>l.status==="approved"&&l.answer_submissions);
 const fields=[["avm-year","শিক্ষাবর্ষ নির্বাচন করুন",s=>s.exam_year],["avm-board","বোর্ড নির্বাচন করুন",s=>s.board_name],["avm-gender","মাদরাসার ধরন নির্বাচন করুন",s=>s.madrasa_gender],["avm-class","শ্রেণি / জামাত নির্বাচন করুন",s=>s.class_name],["avm-subject","বিষয় / কিতাব নির্বাচন করুন",s=>s.subject_name]];
 const submissions=l=>l.answer_submissions||{},labels={male:"ছাত্র",female:"ছাত্রী",both:"উভয়"};
 const selections=Object.fromEntries(fields.map(([id])=>[id,$(id)?.value||""]));
 let eligible=all.slice(),selected={};
 fields.forEach(([id,placeholder,get])=>{
  const values=[...new Set(eligible.map(l=>String(get(submissions(l))||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));
  const el=$(id);if(!el)return;
  el.innerHTML='<option value="">'+placeholder+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(labels[v]||v)+'</option>').join("");
  selected[id]=values.includes(selections[id])?selections[id]:"";el.value=selected[id];
  if(selected[id])eligible=eligible.filter(l=>String(get(submissions(l))||"").trim()===selected[id]);
 });
 const ready=fields.every(([id])=>!!selected[id]);
 const rows=ready?all.filter(l=>fields.every(([id,,get])=>String(get(submissions(l))||"").trim()===selected[id])):[];
 const requests=cache.answer_purchase_requests||[],access=cache.answer_purchase_access||[];
 const owned=new Set(access.map(a=>a.listing_id)),pending=new Set(requests.filter(r=>["pending","approved"].includes(String(r.status).toLowerCase())).map(r=>r.listing_id));
 const priceInfo=l=>{const raw=l?.price,amount=raw===null||raw===undefined||String(raw).trim()===""?NaN:Number(raw);return {amount,valid:Number.isFinite(amount)&&amount>=0,free:Number.isFinite(amount)&&amount===0};};
 const listingsHTML=ready?rows.map(l=>{const s=submissions(l),p=priceInfo(l);let action=owned.has(l.listing_id)?'<span class="qss-status-pill published">ক্রয়কৃত</span>':pending.has(l.listing_id)?'<span class="qss-status-pill neutral">পেমেন্ট যাচাই / অনুমোদনের অপেক্ষায়</span>':p.free?'<button class="btn btn-primary btn-small" data-answer-free="'+l.listing_id+'">ফ্রি পড়ুন / ডাউনলোড</button>':p.valid?'<p class="notice">এটি দেখতে মূল্য পরিশোধ করতে হবে।</p><button class="btn btn-primary btn-small" data-answer-buy="'+l.listing_id+'">মূল্য পরিশোধ করুন</button>':'<p class="notice">এই উত্তরপত্রের ক্রয়মূল্য পাওয়া যায়নি। অনুগ্রহ করে পরে চেষ্টা করুন।</p>';const priceLabel=p.valid?(p.free?'<b>ফ্রি</b>':'<b>৳'+p.amount.toLocaleString("bn-BD")+'</b>'):'<b>মূল্য অনুপলব্ধ</b>';return '<article class="paper-order-card"><h4>'+esc(s.subject_name||"উত্তরপত্র")+' • '+esc(s.exam_year||"")+'</h4><p>'+esc(s.board_name||"")+' • '+esc(labels[s.madrasa_gender]||s.madrasa_gender||"")+' • '+esc(s.class_name||"")+'</p><p class="answer-purchase-price-display">ক্রয় মূল্য: '+priceLabel+'</p>'+action+'</article>'}).join(""):'<div class="empty">উত্তরপত্র দেখতে শিক্ষাবর্ষ, বোর্ড, মাদরাসার ধরন, শ্রেণি/জামাত ও বিষয়—সবগুলো ফিল্টার নির্বাচন করুন।</div>';
 if(host)host.innerHTML=listingsHTML||'<div class="empty">নির্বাচিত শ্রেণি ও অন্যান্য ফিল্টারে কোনো অনুমোদিত উত্তরপত্র পাওয়া যায়নি।</div>';
 if(market)market.innerHTML=listingsHTML||'<div class="empty">নির্বাচিত শ্রেণি ও অন্যান্য ফিল্টারে কোনো অনুমোদিত উত্তরপত্র পাওয়া যায়নি।</div>';
 if(filterHost&&!filterHost.dataset.qssBound){filterHost.addEventListener("change",e=>{const index=fields.findIndex(([id])=>id===e.target.id);if(index<0)return;fields.slice(index+1).forEach(([id])=>{const el=$(id);if(el)el.value=""});renderAnswerMarketplaceListings()});filterHost.dataset.qssBound="1"}
}
async function renderAnswerMarketplace(){
 renderAnswerMarketplaceListings();
 const requests=cache.answer_purchase_requests||[],access=cache.answer_purchase_access||[];
 $("my-answer-purchases").innerHTML=requests.map(r=>{const s=r.answer_marketplace_listings?.answer_submissions||{};return '<article class="paper-order-admin"><b>'+esc(s.subject_name||"উত্তরপত্র")+' • '+esc(s.exam_year||"")+'</b><p>৳'+Number(r.amount).toLocaleString("bn-BD")+' • '+(r.status==="approved"?"অনুমোদিত":r.status==="rejected"?"বাতিল":"পেমেন্ট যাচাই অপেক্ষমাণ")+'</p>'+(r.admin_note?'<small>'+esc(r.admin_note)+'</small>':'')+'</article>'}).join("")||'<div class="empty">কোনো ক্রয় অনুরোধ নেই।</div>';
 let purchased=[];for(const a of access){const s=await api("answer_submissions","GET","select=*&submission_id=eq."+a.submission_id);if(s?.[0])purchased.push({access:a,submission:s[0]})}
 $("my-purchased-answers").innerHTML=await Promise.all(purchased.map(async x=>{const s=x.submission;let content="";if(s.submission_mode==="files"&&s.pdf_path){const r=await fetch(SUPABASE_URL+"/storage/v1/object/sign/answer-submissions/"+s.pdf_path.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({expiresIn:1800})});const d=await r.json();if(r.ok){let u=d.signedURL||d.signedUrl||"";content='<a class="btn btn-primary btn-small" target="_blank" rel="noopener" href="'+esc(u.startsWith("http")?u:SUPABASE_URL+"/storage/v1"+u)+'">উত্তরপত্র দেখুন / ডাউনলোড</a>'}}else{const items=await api("answer_submission_items","GET","select=*&submission_id=eq."+s.submission_id+"&order=sort_order.asc");content=items.map(i=>'<article class="qss-purchased-answer-item"><b>প্রশ্ন '+esc(i.question_number)+' • ('+esc(i.question_juz||"")+')</b><p class="qss-purchased-question">'+esc(i.question||"") +'</p><div class="qss-purchased-answer">'+qssCleanAnswerHtml(i.answer)+'</div></article>').join("")}return '<article class="paper-order-card"><h4>'+esc(s.subject_name)+' • '+esc(s.exam_year)+'</h4><p>'+esc(s.class_name)+'</p>'+content+'</article>'})).then(a=>a.join(""))||'<div class="empty">অনুমোদিত ক্রয়কৃত উত্তরপত্র এখানে পাওয়া যাবে।</div>';
}
async function renderAdminAnswerSales(){
 const listings=cache.answer_marketplace_listings||[],requests=cache.answer_purchase_requests||[];
 const pendingListings=listings.filter(l=>String(l.status||"").toLowerCase()==="pending");
 $("admin-answer-listings").innerHTML=pendingListings.map(l=>{const s=l.answer_submissions||{};return '<article class="paper-order-admin qss-pending-listing"><b>'+esc(s.subject_name||"উত্তরপত্র")+'</b><div class="toolbar"><button class="btn btn-primary btn-small" data-listing-review="'+l.listing_id+'" data-state="approved">বিক্রয় অনুমোদন</button><button class="btn btn-danger btn-small" data-listing-review="'+l.listing_id+'" data-state="rejected">বাতিল</button></div></article>'}).join("")||'<div class="empty">কোনো অপেক্ষমাণ বিক্রয় অনুমোদন নেই।</div>';
 const pending=requests.filter(r=>String(r.status||"").toLowerCase()==="pending");
 const purchaseTable=items=>items.length?'<div class="table-wrap"><table class="admin-order-table"><thead><tr><th>উত্তরপত্র</th><th>ক্রেতা</th><th>মূল্য</th><th>পেমেন্ট তথ্য</th><th>তারিখ</th><th>অবস্থা</th><th>কার্যক্রম</th></tr></thead><tbody>'+items.map(r=>{
  const s=r.answer_marketplace_listings?.answer_submissions||{},u=cache.users.find(x=>x.user_id===r.buyer_id)||{},status=String(r.status||"").toLowerCase();
  const action=status==="pending"?'<button class="btn btn-primary btn-small" data-purchase-review="'+r.request_id+'" data-state="approved">যাচাই ও অনুমোদন</button><button class="btn btn-danger btn-small" data-purchase-review="'+r.request_id+'" data-state="rejected">বাতিল</button>':'—';
  return '<tr><td><b>'+esc(s.subject_name||"উত্তরপত্র")+'</b><br>'+esc(s.class_name||"—")+' • '+esc(s.exam_year||"")+'</td><td>'+esc(u.name||"—")+'<br>সদস্য কোড: '+esc(u.member_code||"কোড তৈরি হয়নি")+'<br>'+esc(u.mobile||"—")+'</td><td>৳'+Number(r.amount||0).toLocaleString("bn-BD")+'</td><td>'+esc(r.payment_method||"—")+'<br>TrxID: <b>'+esc(r.transaction_id||"—")+'</b><br>প্রেরক: '+esc(r.sender_mobile||"—")+'</td><td>'+new Date(r.created_at).toLocaleString("bn-BD")+'</td><td><span class="badge '+(status==="approved"?"ok":status==="rejected"?"off":"wait")+'">'+(status==="approved"?"অনুমোদিত":status==="rejected"?"বাতিল":"পেন্ডিং")+'</span></td><td>'+action+'</td></tr>';
 }).join("")+'</tbody></table></div>':'<div class="empty">এই তালিকায় কোনো অর্ডার নেই।</div>';
 $("admin-answer-purchases").innerHTML='<h4><span class="qss-answer-report-icon qss-icon-payment" aria-hidden="true">⏳</span><span>পেন্ডিং ক্রয় অনুরোধ ('+pending.length+')</span></h4>'+purchaseTable(pending)+'<div class="divider"></div><h4><span class="qss-answer-report-icon qss-icon-library" aria-hidden="true">📋</span><span>সকল ক্রয় অনুরোধ ('+requests.length+')</span></h4>'+purchaseTable(requests);
 const earnings=cache.answer_seller_earnings||[];$("admin-answer-earnings").innerHTML=earnings.map(x=>{const seller=cache.users.find(u=>u.user_id===x.seller_id)||{},sub=cache.answer_submissions.find(s=>s.submission_id===x.submission_id)||{};return '<article class="paper-order-admin"><b>'+esc(sub.subject_name||"উত্তরপত্র")+'</b><p>বিক্রেতা: '+esc(seller.name||"নাম পাওয়া যায়নি")+' • সদস্য কোড: '+esc(seller.member_code||qssMemberCode(x.seller_id))+' • পাওনা ৳'+Number(x.amount).toLocaleString("bn-BD")+' • '+(x.payout_status==="paid"?"পরিশোধিত":"অপেক্ষমাণ")+'</p>'+(x.payout_status==="pending"?'<button class="btn btn-primary btn-small" data-payout-paid="'+x.earning_id+'">পরিশোধ সম্পন্ন</button>':'')+'</article>'}).join("")||'<div class="empty">কোনো বিক্রয় আয় নেই।</div>';
 renderAdminAnswerUploadOptions();
 renderAdminAnswerVolumes();
}
function renderAdminAnswerUploadOptions(){
 const gender=$("admin-answer-volume-gender"),board=$("admin-answer-volume-board"),klass=$("admin-answer-volume-class"),subject=$("admin-answer-volume-subject");
 if(!gender||!board||!klass||!subject)return;
 const fill=(el,placeholder,values,selected)=>{el.innerHTML='<option value="">'+placeholder+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join("");if(values.includes(selected))el.value=selected;};
 const activeClasses=(cache.paper_classes||[]).filter(x=>x.is_active!==false);
 const renderBoards=(preferred=board.value)=>{
  const names=[...new Set(activeClasses.map(x=>x.board_name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));
  fill(board,"বোর্ড নির্বাচন করুন",names,preferred);board.disabled=!names.length;
  gender.disabled=!board.value;
 };
 const renderSubjects=(preferred=subject.value)=>{
  const names=[...new Set((cache.paper_subjects||[]).filter(x=>x.is_active!==false&&x.madrasa_gender===gender.value&&x.board===board.value&&x.class_name===klass.value).map(x=>x.subject_name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));
  fill(subject,"বিষয় নির্বাচন করুন",names,preferred);subject.disabled=!gender.value||!board.value||!klass.value||!names.length;
 };
 const renderClasses=(preferred=klass.value)=>{
  const names=[...new Set(activeClasses.filter(x=>x.madrasa_gender===gender.value&&x.board_name===board.value).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)).map(x=>x.class_name).filter(Boolean))];
  fill(klass,"শ্রেণী নির্বাচন করুন",names,preferred);klass.disabled=!gender.value||!board.value||!names.length;renderSubjects();
 };
 if(!gender.dataset.qssBound){
  board.addEventListener("change",()=>{
   gender.disabled=!board.value;
   gender.value="";
   fill(klass,"আগে মাদরাসার ধরন নির্বাচন করুন",[],"");
   fill(subject,"আগে শ্রেণী নির্বাচন করুন",[],"");
   klass.disabled=subject.disabled=true;
   if(!board.value)gender.value="";
  });
  gender.addEventListener("change",()=>{renderClasses("");renderSubjects("");});
  klass.addEventListener("change",()=>renderSubjects(""));
  gender.dataset.qssBound="1";
 }
 renderBoards();
 if(!board.value){
  gender.value="";gender.disabled=true;fill(klass,"আগে বোর্ড নির্বাচন করুন",[],"");fill(subject,"আগে শ্রেণী নির্বাচন করুন",[],"");klass.disabled=subject.disabled=true;return;
 }
 gender.disabled=false;
 if(!gender.value){
  fill(klass,"আগে মাদরাসার ধরন নির্বাচন করুন",[],"");fill(subject,"আগে শ্রেণী নির্বাচন করুন",[],"");klass.disabled=subject.disabled=true;return;
 }
 renderClasses();
}
async function renderAdminAnswerVolumes(){
 const host=$("admin-answer-sales-volume-list");if(!host)return;
 const rows=cache.qss_answer_volumes||[];
 if(!rows.length){host.innerHTML='<div class="empty">এখনো কোনো বিষয়ভিত্তিক উত্তরপত্র ভলিউম তৈরি হয়নি।</div>';return}
 host.innerHTML='<div class="empty">ভলিউম ও PDF তথ্য লোড হচ্ছে...</div>';
 const prepared=await Promise.all(rows.map(async v=>{
  try{
   const links=await api("qss_answer_volume_items","GET","select=submission_id&volume_id=eq."+encodeURIComponent(v.volume_id));
   const submissions=(links||[]).map(x=>(cache.answer_submissions||[]).find(s=>s.submission_id===x.submission_id)).filter(Boolean);
   return {volume:v,submissions};
  }catch(_){return {volume:v,submissions:[]}}
 }));
 const option=key=>'<option value="">সকল '+(key==="exam_year"?"সন":key==="board_name"?"বোর্ড":"শ্রেণি")+'</option>'+[...new Set(prepared.map(x=>String(x.volume[key]||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn",{numeric:true})).map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join("");
 const render=()=>{
  const year=host.querySelector("[data-sales-filter-year]")?.value||"",board=host.querySelector("[data-sales-filter-board]")?.value||"",klass=host.querySelector("[data-sales-filter-class]")?.value||"";
  const filtered=prepared.filter(({volume:v})=>(!year||String(v.exam_year||"")===year)&&(!board||String(v.board_name||"")===board)&&(!klass||String(v.class_name||"")===klass));
  const table=filtered.length?'<div class="qss-volume-table-wrap qss-answer-sales-table-wrap"><table class="qss-volume-table qss-answer-sales-table"><thead><tr><th>সন</th><th>মাদরাসার ধরন</th><th>বোর্ড</th><th>শ্রেণী</th><th>বিষয়</th><th>মূল্য</th><th>অবস্থা</th><th>প্রিভিউ</th><th>ডিলিট</th><th>প্রকাশ / অপ্রকাশ</th></tr></thead><tbody>'+filtered.map(({volume:v,submissions})=>{
   const previews=submissions.map(s=>'<button type="button" class="btn btn-soft btn-small" data-sales-volume-preview="'+esc(s.submission_id)+'">👁️ প্রিভিউ</button>').join('<div class="qss-volume-action-gap"></div>');
   const deletes=submissions.filter(s=>s.user_id===adminSession?.user?.id).map(s=>'<button type="button" class="btn btn-danger btn-small" data-sales-volume-delete="'+esc(s.submission_id)+'" data-volume-id="'+esc(v.volume_id)+'">🗑️ ডিলিট</button>').join('<div class="qss-volume-action-gap"></div>');
   return '<tr><td>'+esc(v.exam_year)+'</td><td>'+(v.madrasa_gender==="male"?"পুরুষ":v.madrasa_gender==="female"?"মহিলা":v.madrasa_gender==="both"?"উভয়":"—")+'</td><td>'+esc(v.board_name)+'</td><td>'+esc(v.class_name)+'</td><td>'+esc(v.subject_name)+'</td><td>৳'+Number(v.price||0).toLocaleString("bn-BD")+'</td><td><span class="qss-status-pill '+(v.is_published?"published":"unpublished")+'">'+(v.is_published?"প্রকাশিত":"অপ্রকাশিত")+'</span></td><td class="qss-volume-action-cell">'+(previews||"—")+'</td><td class="qss-volume-action-cell">'+(deletes||"—")+'</td><td class="qss-volume-action-cell"><button type="button" class="btn btn-soft btn-small" data-sales-volume-publish="'+v.volume_id+'" data-state="'+(!v.is_published)+'">'+(v.is_published?"অপ্রকাশ করুন":"প্রকাশ করুন")+'</button></td></tr>';
  }).join("")+'</tbody></table></div>':'<div class="empty">নির্বাচিত সন, বোর্ড ও শ্রেণিতে কোনো উত্তরপত্র ভলিউম পাওয়া যায়নি।</div>';
  const result=host.querySelector("[data-sales-volume-results]");if(result)result.innerHTML=table;
 };
 host.innerHTML='<div class="qss-admin-volume-filters"><label>সন <select data-sales-filter-year>'+option("exam_year")+'</select></label><label>বোর্ড <select data-sales-filter-board>'+option("board_name")+'</select></label><label>শ্রেণি <select data-sales-filter-class>'+option("class_name")+'</select></label><button type="button" class="btn btn-soft btn-small" data-sales-filter-reset>ফিল্টার মুছুন</button></div><div data-sales-volume-results></div>';
 host.querySelectorAll("select").forEach(x=>x.addEventListener("change",render));
 host.querySelector("[data-sales-filter-reset]")?.addEventListener("click",()=>{host.querySelectorAll("select").forEach(x=>x.value="");render();});
 render();
}

if($("admin-answer-volume-upload-form"))$("admin-answer-volume-upload-form").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,btn=e.submitter,status=$("admin-answer-volume-status"),file=$("admin-answer-volume-file").files[0],year=$("admin-answer-volume-year").value.trim(),gender=$("admin-answer-volume-gender").value,board=$("admin-answer-volume-board").value,klass=$("admin-answer-volume-class").value,subject=$("admin-answer-volume-subject").value,price=Number($("admin-answer-volume-price").value),publish=$("admin-answer-volume-publish").checked;
 let storagePath=null,submissionId=null,volumeId=null,listingId=null,submissionSaved=false,volumeCreated=false,listingCreated=false;
 try{
  if(!adminSession?.user?.id||!hasAdminPermission("sales"))throw Error("এই ফিচার ব্যবহারের অনুমতি নেই।");
  if(!year||!board||!klass||!subject||!file||!Number.isFinite(price)||price<0)throw Error("সন, বোর্ড, শ্রেণী, বিষয়, PDF ও সঠিক মূল্য দিন।");
  if(!file.name.toLowerCase().endsWith(".pdf")||(file.type&&file.type!=="application/pdf"))throw Error("শুধু PDF ফাইল আপলোড করা যাবে।");
  if(file.size>50*1024*1024)throw Error("PDF ফাইল ৫০ MB-এর বেশি হতে পারবে না।");
  btn.disabled=true;status.textContent="আগের ভলিউম যাচাই হচ্ছে...";
  const existingVolumes=await api("qss_paper_volumes","GET","select=volume_id,title,exam_year,board_name,madrasa_gender,class_name,subject_name,is_published&volume_type=eq.answer&subject_name=not.is.null");
  const norm=v=>String(v||"").trim().toLocaleLowerCase();
  const duplicate=existingVolumes.find(v=>norm(v.exam_year)===norm(year)&&norm(v.madrasa_gender)===norm(gender)&&norm(v.board_name)===norm(board)&&norm(v.class_name)===norm(klass)&&norm(v.subject_name)===norm(subject));
  if(duplicate)throw Error("এই সন, মাদরাসার ধরন, বোর্ড, শ্রেণী ও বিষয়ের ভলিউম আগে থেকেই আছে: "+duplicate.title+"। একই তথ্য দিয়ে দ্বিতীয় ভলিউম তৈরি করা যাবে না।");
  submissionId=crypto.randomUUID();const safeName=file.name.normalize("NFKD").replace(/[^\w.-]+/g,"_").slice(-100)||"answer.pdf";
  storagePath=adminSession.user.id+"/"+submissionId+"/"+crypto.randomUUID()+"-"+safeName;
  status.textContent="PDF আপলোড হচ্ছে...";
  const up=await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+storagePath,{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/pdf","x-upsert":"false"},body:file});
  if(!up.ok)throw Error("PDF আপলোড হয়নি: "+(await up.text()).slice(0,220));
  status.textContent="উত্তরপত্রের তথ্য সংরক্ষণ হচ্ছে...";
  await api("answer_submissions","POST","",{submission_id:submissionId,user_id:adminSession.user.id,exam_year:year,class_name:klass,subject_name:subject,answer_type:"both",submission_mode:"files",pdf_path:storagePath,source_path:storagePath,status:"approved",board_name:board,madrasa_gender:gender,reviewed_at:new Date().toISOString()});
  submissionSaved=true;
  status.textContent="বিষয়ভিত্তিক ভলিউম তৈরি হচ্ছে...";
  status.textContent="স্বয়ংক্রিয়ভাবে তৈরি বিষয়ভিত্তিক ভলিউম শনাক্ত হচ্ছে...";
  const found=await api("qss_paper_volumes","GET","select=volume_id&volume_type=eq.answer&exam_year=eq."+encodeURIComponent(year)+"&board_name=eq."+encodeURIComponent(board)+"&class_name=eq."+encodeURIComponent(klass)+"&madrasa_gender=eq."+encodeURIComponent(gender)+"&subject_name=eq."+encodeURIComponent(subject)+"&limit=1");
  volumeId=found?.[0]?.volume_id;if(!volumeId)throw Error("উত্তরপত্র জমা হয়েছে, কিন্তু স্বয়ংক্রিয় ভলিউম শনাক্ত করা যায়নি।");
  volumeCreated=true;
  await api("qss_paper_volumes","PATCH","volume_id=eq."+volumeId,{price,is_published:publish});
  const listing=await api("answer_marketplace_listings","POST","",{submission_id:submissionId,seller_id:adminSession.user.id,price,status:publish?"approved":"paused"});listingCreated=true;listingId=listing?.listing_id||null;
  status.textContent="সফলভাবে PDF আপলোড, ভলিউম ও ক্রয় তালিকা তৈরি হয়েছে।";
  form.reset();renderAdminAnswerUploadOptions();
  try{await loadAdmin()}catch(refreshError){console.error("Answer volume refresh failed",refreshError)}
 }catch(err){
  if(listingCreated&&listingId){try{await api("answer_marketplace_listings","DELETE","listing_id=eq."+listingId)}catch(_){}}
  if(volumeCreated&&volumeId){try{await api("qss_answer_volume_items","DELETE","volume_id=eq."+volumeId+"&submission_id=eq."+submissionId)}catch(_){}try{await api("qss_paper_volumes","DELETE","volume_id=eq."+volumeId)}catch(_){}}
  if(submissionSaved&&submissionId){try{await api("answer_submissions","DELETE","submission_id=eq."+submissionId)}catch(_){}}
  if(storagePath){try{await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+storagePath,{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token()}})}catch(_){}}
  status.textContent="আপলোড সম্পন্ন হয়নি: "+err.message;
 }finally{btn.disabled=false}
});
document.addEventListener("click",async e=>{
 const preview=e.target.closest("[data-sales-volume-preview]");
 if(preview){
  const win=window.open("about:blank","_blank");
  try{
   if(!hasAdminPermission("sales"))throw Error("অনুমতি নেই");
   const rows=await api("answer_submissions","GET","select=pdf_path,submission_mode&submission_id=eq."+encodeURIComponent(preview.dataset.salesVolumePreview));
   const path=rows?.[0]?.pdf_path;if(!path||rows[0].submission_mode!=="files")throw Error("এই উত্তরপত্রের PDF পাওয়া যায়নি");
   const r=await fetch(SUPABASE_URL+"/storage/v1/object/sign/answer-submissions/"+path.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:600})});
   const d=await r.json();if(!r.ok)throw Error(d.message||"প্রিভিউ লিংক তৈরি হয়নি");
   const signed=d.signedURL||d.signedUrl||"";if(!signed)throw Error("প্রিভিউ লিংক পাওয়া যায়নি");
   if(win)win.location.href=signed.startsWith("http")?signed:SUPABASE_URL+"/storage/v1"+signed;else throw Error("নতুন ট্যাব খোলা যায়নি");
  }catch(err){if(win)win.close();alert("প্রিভিউ খোলা যায়নি: "+err.message)}
  return;
 }
 const del=e.target.closest("[data-sales-volume-delete]");
 if(del){
  if(!hasAdminPermission("sales")){alert("এই কাজের অনুমতি নেই");return}
  const submissionId=del.dataset.salesVolumeDelete,volumeId=del.dataset.volumeId;
  if(!confirm("এই আপলোড করা উত্তরপত্রটি স্থায়ীভাবে ডিলিট করবেন? কোনো ক্রয় অনুরোধ/অনুমোদিত ক্রয়/বিক্রয় হিসাব থাকলে নিরাপত্তার জন্য ডিলিট বন্ধ থাকবে।"))return;
  del.disabled=true;
  try{
   const subRows=await api("answer_submissions","GET","select=submission_id,user_id,pdf_path&submission_id=eq."+encodeURIComponent(submissionId));
   const sub=subRows?.[0];if(!sub||sub.user_id!==adminSession?.user?.id)throw Error("শুধু এই অ্যাডমিনের সরাসরি আপলোড করা উত্তরপত্র ডিলিট করা যাবে");
   const listings=await api("answer_marketplace_listings","GET","select=listing_id&submission_id=eq."+encodeURIComponent(submissionId));
   for(const listing of listings||[]){
    const [requests,access,earnings]=await Promise.all([
     api("answer_purchase_requests","GET","select=request_id&listing_id=eq."+encodeURIComponent(listing.listing_id)),
     api("answer_purchase_access","GET","select=listing_id&listing_id=eq."+encodeURIComponent(listing.listing_id)),
     api("answer_seller_earnings","GET","select=earning_id&listing_id=eq."+encodeURIComponent(listing.listing_id))
    ]);
    if((requests||[]).length||(access||[]).length||(earnings||[]).length)throw Error("এই উত্তরপত্রের ক্রয় অনুরোধ বা বিক্রয় হিসাব রয়েছে। রেকর্ড অক্ষত রাখতে ডিলিট করা যাচ্ছে না; আগে বিক্রয় স্থগিত করুন।");
   }
   if(sub.pdf_path){
    const rm=await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+sub.pdf_path.split("/").map(encodeURIComponent).join("/"),{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token}});
    if(!rm.ok)throw Error("PDF ফাইল মুছতে পারেনি: "+(await rm.text()).slice(0,180));
   }
   for(const listing of listings||[])await api("answer_marketplace_listings","DELETE","listing_id=eq."+encodeURIComponent(listing.listing_id));
   await api("qss_answer_volume_items","DELETE","volume_id=eq."+encodeURIComponent(volumeId)+"&submission_id=eq."+encodeURIComponent(submissionId));
   const remaining=await api("qss_answer_volume_items","GET","select=submission_id&volume_id=eq."+encodeURIComponent(volumeId));
   if(!(remaining||[]).length)await api("qss_paper_volumes","DELETE","volume_id=eq."+encodeURIComponent(volumeId));
   await api("answer_submissions","DELETE","submission_id=eq."+encodeURIComponent(submissionId));
   alert("উত্তরপত্র ও PDF সফলভাবে ডিলিট হয়েছে।");await loadAdmin();
  }catch(err){alert("ডিলিট করা যায়নি: "+err.message);del.disabled=false}
  return;
 }
});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-sales-volume-publish]");if(!b)return;try{if(!hasAdminPermission("sales"))throw Error("অনুমতি নেই");await api("qss_paper_volumes","PATCH","volume_id=eq."+b.dataset.salesVolumePublish,{is_published:b.dataset.state==="true"});const linked=await api("qss_answer_volume_items","GET","select=submission_id&volume_id=eq."+b.dataset.salesVolumePublish);for(const item of linked||[])await api("answer_marketplace_listings","PATCH","submission_id=eq."+item.submission_id,{status:b.dataset.state==="true"?"approved":"paused"});await loadAdmin()}catch(err){alert("ভলিউমের অবস্থা পরিবর্তন হয়নি: "+err.message)}});
document.addEventListener("click",async e=>{
 const buy=e.target.closest("[data-answer-buy]");if(buy){const l=(cache.answer_marketplace_listings||[]).find(x=>x.listing_id===buy.dataset.answerBuy);if(!l)return;const amount=l.price===null||l.price===undefined||String(l.price).trim()===""?NaN:Number(l.price);if(!Number.isFinite(amount)||amount<=0){alert("এই উত্তরপত্রের সঠিক ক্রয়মূল্য পাওয়া যায়নি। অনুগ্রহ করে অ্যাডমিনের সঙ্গে যোগাযোগ করুন।");return;}$("answer-purchase-title").textContent=(l.answer_submissions?.subject_name||"উত্তরপত্র")+" ক্রয়";$("answer-purchase-message").textContent="এটি দেখতে মূল্য পরিশোধ করতে হবে।";$("answer-purchase-price").textContent="পরিশোধযোগ্য মূল্য: ৳"+amount.toLocaleString("bn-BD");$("answer-purchase-instructions").textContent="";$("answer-purchase-form").reset();$("answer-purchase-listing").value=l.listing_id;$("answer-purchase-status").textContent="";$("answer-purchase-modal").style.display="flex";return}
 const free=e.target.closest("[data-answer-free]");if(free){const win=window.open("about:blank","_blank");try{const l=(cache.answer_marketplace_listings||[]).find(x=>x.listing_id===free.dataset.answerFree);if(!l)return;const rows=await api("answer_submissions","GET","select=pdf_path&submission_id=eq."+l.submission_id),path=rows?.[0]?.pdf_path;if(!path)throw Error("PDF পাওয়া যায়নি");const r=await fetch(SUPABASE_URL+"/storage/v1/object/sign/answer-submissions/"+path.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({expiresIn:1800})});const d=await r.json();if(!r.ok)throw Error(d.message||"PDF খোলা যায়নি");const u=d.signedURL||d.signedUrl||"";if(win)win.location.href=u.startsWith("http")?u:SUPABASE_URL+"/storage/v1"+u;else throw Error("নতুন ট্যাব খোলা যায়নি")}catch(err){if(win)win.close();alert("উত্তরপত্র খোলা যায়নি: "+err.message)}}
});
const purchaseModal=$("answer-purchase-modal");
if(purchaseModal){
 const closeAnswerPurchase=()=>{purchaseModal.style.display="none"};
 $("answer-purchase-close")?.addEventListener("click",closeAnswerPurchase);
 $("answer-purchase-cancel")?.addEventListener("click",closeAnswerPurchase);
 $("answer-purchase-method")?.addEventListener("change",()=>{const method=$("answer-purchase-method").value,key=answerPayKey(method),row=(cache.settings||[]).find(x=>x.key===key);$("answer-purchase-instructions").textContent=method?(row?.value||"পেমেন্ট নম্বর/তথ্য অ্যাডমিনের কাছ থেকে সংগ্রহ করুন।"):""});
 $("answer-purchase-form")?.addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter,status=$("answer-purchase-status"),id=$("answer-purchase-listing").value,l=(cache.answer_marketplace_listings||[]).find(x=>x.listing_id===id);if(!l)return;btn.disabled=true;status.textContent="পেমেন্ট তথ্য জমা হচ্ছে...";try{const method=$("answer-purchase-method").value,tx=$("answer-purchase-transaction").value.trim(),amount=l.price===null||l.price===undefined||String(l.price).trim()===""?NaN:Number(l.price);if(!method||!tx)throw Error("পেমেন্ট মাধ্যম ও ট্রানজ্যাকশন আইডি দিন।");if(!Number.isFinite(amount)||amount<=0)throw Error("উত্তরপত্রের সঠিক ক্রয়মূল্য পাওয়া যায়নি।");await api("answer_purchase_requests","POST","",{listing_id:id,buyer_id:memberSession.user.id,amount,payment_method:method,transaction_id:tx,sender_mobile:$("answer-purchase-sender").value.trim()||null,status:"pending"});status.textContent="পেমেন্টের তথ্য জমা হয়েছে। এডমিন যাচাই ও অনুমোদনের পর উত্তরপত্র পাওয়া যাবে।";qssMemberPanelLoads.delete("answer-marketplace-area");await loadMemberPanelData("#answer-marketplace-area");setTimeout(closeAnswerPurchase,900)}catch(err){status.textContent="জমা হয়নি: "+err.message}finally{btn.disabled=false}});
}



if($("new-admin-permissions"))renderPermissionChecks($("new-admin-permissions"));
$("eligible-member-search")?.addEventListener("input",renderEligibleMembers);
$("eligible-members-list")?.addEventListener("click",e=>{const b=e.target.closest("[data-select-admin-member]");if(!b)return;const m=(cache.qss_eligible_members||[]).find(x=>x.user_id===b.dataset.selectAdminMember);if(!m)return;$("selected-admin-user-id").value=m.user_id;$("selected-admin-member").innerHTML='<b>'+esc(m.name||"নাম নেই")+'</b><p>সদস্য কোড: '+esc(m.member_code||m.code||"—")+' • মোবাইল: '+esc(m.mobile||"—")+' • ইমেইল: '+esc(m.email||"—")+'</p>';$("appoint-admin-submit").disabled=false;});
$("new-admin-permissions")?.addEventListener("click",e=>{const bulk=e.target.closest("[data-permissions-select]");if(bulk)bulk.closest(".admin-permission-grid")?.querySelectorAll("[data-admin-permission]").forEach(c=>c.checked=bulk.dataset.permissionsSelect==="all")});
$("appoint-admin-form")?.addEventListener("submit",async e=>{e.preventDefault();const btn=$("appoint-admin-submit"),status=$("admin-create-status"),user_id=$("selected-admin-user-id").value;if(!user_id){status.textContent="আগে একজন সদস্য নির্বাচন করুন।";return}btn.disabled=true;status.textContent="সদস্যকে অ্যাডমিন হিসেবে নিয়োগ করা হচ্ছে...";try{await adminManagementRequest({action:"appoint",user_id,permissions:readPermissionChecks($("new-admin-permissions"))});status.textContent="নির্বাচিত সদস্যকে অ্যাডমিন হিসেবে নিয়োগ দেওয়া হয়েছে।";$("selected-admin-user-id").value="";$("selected-admin-member").textContent="নতুন সদস্য নির্বাচন করুন।";$("appoint-admin-form").reset();renderPermissionChecks($("new-admin-permissions"));await loadEligibleMembers();await loadAdminAccounts()}catch(err){status.textContent="নিয়োগ হয়নি: "+err.message}finally{btn.disabled=false}});
$("admin-list-refresh")?.addEventListener("click",async()=>{await loadEligibleMembers();await loadAdminAccounts()});
$("admin-accounts-list")?.addEventListener("click",async e=>{const bulk=e.target.closest("[data-permissions-select]");if(bulk){bulk.closest(".admin-permission-grid")?.querySelectorAll("[data-admin-permission]").forEach(c=>c.checked=bulk.dataset.permissionsSelect==="all");return;}const b=e.target.closest("[data-admin-save],[data-admin-deactivate],[data-admin-activate],[data-admin-delete]");if(!b)return;const card=b.closest("[data-admin-card]"),user_id=b.dataset.adminSave||b.dataset.adminDeactivate||b.dataset.adminActivate||b.dataset.adminDelete;if(!card)return;b.disabled=true;try{if(b.dataset.adminSave){await adminManagementRequest({action:"update",user_id,full_name:card.querySelector("[data-edit-name]").value.trim(),permissions:readPermissionChecks(card.querySelector("[data-edit-permissions]"))});alert("পারমিশন আপডেট হয়েছে। সংশ্লিষ্ট অ্যাডমিনকে নতুন করে লগইন করতে বলুন।")}else if(b.dataset.adminDeactivate){if(!confirm("এই অ্যাডমিনকে স্থগিত করবেন? তার অ্যাডমিন অ্যাক্সেস বন্ধ হবে।"))return;await adminManagementRequest({action:"deactivate",user_id});alert("অ্যাডমিন স্থগিত করা হয়েছে।")}else if(b.dataset.adminActivate){await adminManagementRequest({action:"activate",user_id});alert("অ্যাডমিন পুনরায় সক্রিয় করা হয়েছে।")}else if(b.dataset.adminDelete){if(!confirm("এই অ্যাডমিন নিয়োগ স্থায়ীভাবে ডিলিট করবেন? সদস্যের মূল অ্যাকাউন্ট ও সদস্য কোড থাকবে, শুধু অ্যাডমিন অধিকার বাতিল হবে।"))return;await adminManagementRequest({action:"delete",user_id});alert("অ্যাডমিন নিয়োগ ডিলিট হয়েছে।")}await loadAdminAccounts();await loadEligibleMembers()}catch(err){alert("কাজটি সম্পন্ন হয়নি: "+err.message)}finally{b.disabled=false}});

async function renderAdminAnswerSubmissions(){
 const el=$("admin-answer-submissions");if(!el)return;
 const all=(cache.answer_submissions||[]).filter(s=>String(s.status||"").toLowerCase()!=="draft"),users=cache.users||[];
 const fields=[["year","exam_year","সকল শিক্ষাবর্ষ"],["board","board_name","সকল বোর্ড"],["gender","madrasa_gender","সব ধরন"],["class","class_name","সকল জামাত"],["subject","subject_name","সকল বিষয়"]];
 const options=(key)=>[...new Set(all.map(x=>String(x[key]||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));
 const select=(id,label,values,placeholder)=>'<label class="qss-as-filter"><span>'+label+'</span><select id="'+id+'"><option value="">'+placeholder+'</option>'+values.map(v=>{const value=Array.isArray(v)?v[0]:v,title=Array.isArray(v)?v[1]:v;return '<option value="'+esc(value)+'">'+esc(title)+'</option>'}).join("")+'</select></label>';
 const existing=Object.fromEntries(["year","board","gender","class","subject","coverage","status","mode"].map(k=>[k,$("as-filter-"+k)?.value||""]));
 const statuses=[["pending","যাচাইাধীন"],["approved","অনুমোদিত"],["rejected","বাতিল"]];
 const modes=[["files","PDF + মূল ফাইল"],["typed","অনলাইনে লেখা"]],coverage=[["full","পূর্ণাঙ্গ"],["partial","আংশিক"],["unknown","পুরোনো / নির্ধারিত নয়"]];
 const grouped=new Map();
 for(const s of all){const k=s.category_key||[s.exam_year,s.board_name,s.madrasa_gender,s.class_name,s.subject_name].join("|").toLowerCase();grouped.set(k,(grouped.get(k)||0)+1)}
 const countStatus=status=>all.filter(s=>String(s.status||"pending").toLowerCase()===status).length;
 const controls='<div class="qss-as-overview"><div class="qss-as-stat"><b>'+all.length.toLocaleString("bn-BD")+'</b><span>মোট জমা</span></div><div class="qss-as-stat"><b>'+countStatus("pending").toLocaleString("bn-BD")+'</b><span>যাচাইাধীন</span></div><div class="qss-as-stat"><b>'+countStatus("approved").toLocaleString("bn-BD")+'</b><span>অনুমোদিত</span></div><div class="qss-as-stat"><b>'+countStatus("rejected").toLocaleString("bn-BD")+'</b><span>বাতিল</span></div><div class="qss-as-stat"><b>'+grouped.size.toLocaleString("bn-BD")+'</b><span>স্বয়ংক্রিয় বিভাগ</span></div></div><div class="qss-as-filter-grid">'+select("as-filter-year","শিক্ষাবর্ষ",options("exam_year"),"সকল শিক্ষাবর্ষ")+select("as-filter-board","বোর্ড",options("board_name"),"সকল বোর্ড")+select("as-filter-gender","মাদরাসার ধরন",options("madrasa_gender"),"সব ধরন")+select("as-filter-class","জামাত",options("class_name"),"সকল জামাত")+select("as-filter-subject","বিষয় / কিতাব",options("subject_name"),"সকল বিষয়")+select("as-filter-coverage","উত্তরপত্রের পরিধি",coverage,"সব পরিধি")+select("as-filter-status","অবস্থা",statuses,"সকল অবস্থা")+select("as-filter-mode","জমার ধরন",modes,"সব পদ্ধতি")+'</div><p class="qss-as-filter-help">বিভাগ স্বয়ংক্রিয়ভাবে শিক্ষাবর্ষ → বোর্ড → মাদরাসার ধরন → জামাত → বিষয়/কিতাব অনুযায়ী সাজানো। অনুমোদিত উত্তরপত্র সংশ্লিষ্ট ভলিউমে যুক্ত হবে।</p>';
 el.innerHTML=controls+'<div id="qss-as-results"></div>';
 for(const k of ["year","board","gender","class","subject","coverage","status","mode"]){const c=$("as-filter-"+k);if(c){c.value=existing[k];c.onchange=()=>renderAdminAnswerSubmissions()}}
 const filtered=all.filter(s=>(!$("as-filter-year").value||s.exam_year===$("as-filter-year").value)&&(!$("as-filter-board").value||s.board_name===$("as-filter-board").value)&&(!$("as-filter-gender").value||s.madrasa_gender===$("as-filter-gender").value)&&(!$("as-filter-class").value||s.class_name===$("as-filter-class").value)&&(!$("as-filter-subject").value||s.subject_name===$("as-filter-subject").value)&&(!$("as-filter-coverage").value||($("as-filter-coverage").value==="unknown"?!s.coverage_type:s.coverage_type===$("as-filter-coverage").value))&&(!$("as-filter-status").value||String(s.status||"pending").toLowerCase()===$("as-filter-status").value)&&(!$("as-filter-mode").value||s.submission_mode===$("as-filter-mode").value));
 const results=$("qss-as-results");
 if(!filtered.length){results.innerHTML='<div class="empty">নির্বাচিত ফিল্টারে কোনো উত্তরপত্র পাওয়া যায়নি।</div>';return}
 const statusLabel=s=>s==="approved"?"অনুমোদিত":s==="rejected"?"বাতিল":"যাচাইাধীন";
 const genderLabel=g=>g==="female"?"ছাত্রী":g==="male"?"ছাত্র":g==="both"?"উভয়":g||"—";
 const ordered=[...filtered].sort((a,b)=>[a.exam_year,a.board_name,a.madrasa_gender,a.class_name,a.subject_name].join("|").localeCompare([b.exam_year,b.board_name,b.madrasa_gender,b.class_name,b.subject_name].join("|"),"bn")||new Date(b.created_at)-new Date(a.created_at));
 let rows="";
 for(const s of ordered){
  const items=s.submission_mode==="typed"?await api("answer_submission_items","GET","select=*&submission_id=eq."+s.submission_id+"&order=sort_order.asc"):[],owner=users.find(u=>String(u.user_id)===String(s.user_id))||{};
  const memberId=owner.member_code||owner.code||qssMemberCode(s.user_id);
  const code=s.answer_code?'<b>'+esc(s.answer_code)+'</b>':'<span class="status">অনুমোদনের পর তৈরি হবে</span>';
  const details=s.submission_mode==="files"?'<div class="qss-as-detail-actions"><button class="btn btn-soft btn-small" data-as-file="'+esc(s.pdf_path||"")+'">PDF দেখুন</button><button class="btn btn-soft btn-small" data-as-file="'+esc(s.source_path||"")+'">মূল ফাইল দেখুন</button></div>':'<div class="qss-as-answers">'+(items.map(i=>'<article class="qss-admin-answer-item"><b>প্রশ্ন '+esc(i.question_number)+' • জুয '+esc(i.question_juz)+'</b><p class="qss-admin-question-text">'+esc(i.question||"")+'</p><div>'+qssCleanAnswerHtml(i.answer)+'</div><small>রেফারেন্স: '+esc(i.reference_page||"—")+'</small></article>').join("")||"উত্তর সংযুক্ত নেই")+'</div><button class="btn btn-soft btn-small" data-as-print="'+s.submission_id+'">প্রিন্ট / PDF তৈরি</button>';
  const state=String(s.status||"pending").toLowerCase();
  rows+='<tr><td>'+esc(s.exam_year||"—")+'</td><td>'+esc(s.board_name||"—")+'</td><td>'+esc(genderLabel(s.madrasa_gender))+'</td><td>'+esc(s.class_name||"—")+'</td><td>'+esc(s.subject_name||"—")+'</td><td>'+(s.coverage_type==="full"?"পূর্ণাঙ্গ":s.coverage_type==="partial"?"আংশিক":"নির্ধারিত নয়")+'</td><td><strong>'+esc(memberId)+'</strong>'+(owner.name?'<small class="qss-as-note">'+esc(owner.name)+'</small>':"")+'</td><td>'+code+'</td><td>'+esc(s.answer_type==="both"?"উভয়":s.answer_type||"—")+'<small class="qss-as-note">'+(s.submission_mode==="files"?"PDF + মূল ফাইল":"অনলাইনে লেখা")+'</small></td><td><span class="badge '+(state==="approved"?"ok":state==="rejected"?"off":"wait")+'">'+statusLabel(state)+'</span><small class="qss-as-note">'+new Date(s.created_at).toLocaleString("bn-BD")+'</small>'+details+'</td><td>'+(state==="pending"?'<button class="btn btn-primary btn-small" data-as-review="'+s.submission_id+'" data-state="approved">অনুমোদন</button>':"—")+'</td><td>'+(state==="pending"?'<button class="btn btn-danger btn-small" data-as-review="'+s.submission_id+'" data-state="rejected">বাতিল</button>':"—")+'</td></tr>';
 }
 results.innerHTML='<div class="qss-as-result-head"><b>ফলাফল: '+filtered.length.toLocaleString("bn-BD")+'টি</b><span>সাজানো বিভাগ: '+new Set(filtered.map(s=>s.category_key||[s.exam_year,s.board_name,s.madrasa_gender,s.class_name,s.subject_name].join("|"))).size.toLocaleString("bn-BD")+'টি</span></div><div class="qss-admin-table-wrap"><table class="qss-admin-data-table qss-answer-submissions-table"><thead><tr><th>শিক্ষাবর্ষ</th><th>বোর্ড</th><th>মাদরাসার ধরন</th><th>শ্রেণি</th><th>বিষয় / কিতাব</th><th>পরিধি</th><th>সদস্য আইডি</th><th>QSP কোড</th><th>উত্তরের ধরন</th><th>উত্তর / ফাইল ও অবস্থা</th><th>অনুমোদন</th><th>বাতিল</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}async function qssSaveAnswerDraft(){
 const status=$("ans-status"),btn=$("ans-save-draft");
 if(!memberSession?.user?.id){status.textContent="খসড়া সংরক্ষণের জন্য সদস্য হিসেবে লগইন করুন।";return}
 if(![$("ans-year").value.trim(),$("ans-gender").value,$("ans-board").value,$("ans-class").value,$("ans-subject").value,$("ans-type").value,$("ans-coverage").value].every(Boolean)){status.textContent="খসড়া সংরক্ষণের আগে সন, বোর্ড, মাদরাসার ধরন, শ্রেণি, বিষয়, ভাষা ও পরিধি নির্বাচন করুন।";return}
 if($("ans-mode").value!=="typed"){status.textContent="অনলাইন উত্তর লিখুন পদ্ধতি নির্বাচন করে খসড়া সংরক্ষণ করুন।";return}
 btn.disabled=true;status.textContent="খসড়া সংরক্ষণ হচ্ছে...";
 try{
  const userId=memberSession.user.id,profile=(await api("users","GET","select=name,member_code,mobile&user_id=eq."+userId+"&limit=1"))[0]||{};
  const existing=(await api("answer_submissions","GET","select=*&user_id=eq."+userId+"&status=eq.draft&limit=1"))[0]||null,id=existing?.submission_id||crypto.randomUUID();
  const body={user_id:userId,exam_year:$("ans-year").value.trim(),board_name:$("ans-board").value,madrasa_gender:$("ans-gender").value,class_name:$("ans-class").value,subject_name:$("ans-subject").value,answer_type:$("ans-type").value,coverage_type:$("ans-coverage").value,submission_mode:"typed",status:"draft",author_name_snapshot:profile.name||memberSession.user.user_metadata?.name||"",author_member_code_snapshot:profile.member_code||"",author_mobile_snapshot:profile.mobile||""};
  if(existing)await api("answer_submissions","PATCH","submission_id=eq."+id,body);else await api("answer_submissions","POST","",{submission_id:id,...body});
  await api("answer_submission_items","DELETE","submission_id=eq."+id);
  const rows=[...document.querySelectorAll(".ans-item")].map((x,i)=>({submission_id:id,question_number:x.querySelector(".ans-qno").value.trim()||null,question_juz:x.querySelector(".ans-juz").value.trim()||null,question:x.querySelector(".ans-question").value.trim(),answer:qssAnswerEditor(x),reference_page:x.querySelector(".ans-page").value.trim()||null,sort_order:i+1}));
  if(rows.length)await api("answer_submission_items","POST","",rows);
  window.qssActiveAnswerDraftId=id;status.textContent="খসড়া নিরাপদে সংরক্ষিত হয়েছে। পরে আগের খসড়া খুলে কাজ চালিয়ে যেতে পারবেন।";
 }catch(err){status.textContent="খসড়া সংরক্ষণ হয়নি: "+err.message}finally{btn.disabled=false}
}
$("ans-save-draft")?.addEventListener("click",qssSaveAnswerDraft);
async function qssAnswerSubmissionFingerprint(parts){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(parts)));
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
async function qssAnswerFileFingerprint(file){
 const digest=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
const qssAnswerSubmitForm=$("answer-submission-form");qssAnswerSubmitForm?.addEventListener("invalid",e=>{const field=e.target?.closest?.(".field"),label=field?.querySelector("label")?.textContent?.trim()||e.target?.getAttribute?.("aria-label")||"প্রয়োজনীয় তথ্য";$("ans-status").textContent=label+" পূরণ/নির্বাচন করুন।"},true);qssAnswerSubmitForm?.querySelector('button[type="submit"]')?.addEventListener("click",()=>{if(!qssAnswerSubmitForm.checkValidity()){const invalid=qssAnswerSubmitForm.querySelector(":invalid"),field=invalid?.closest?.(".field"),label=field?.querySelector("label")?.textContent?.trim()||"প্রয়োজনীয় তথ্য";$("ans-status").textContent=label+" পূরণ/নির্বাচন করুন।"}});
$("answer-submission-form").addEventListener("submit",async e=>{e.preventDefault();if(![$("ans-year")?.value?.trim(),$("ans-board")?.value?.trim(),$("ans-gender")?.value?.trim(),$("ans-class")?.value?.trim(),$("ans-subject")?.value?.trim(),$("ans-type")?.value,$("ans-mode")?.value].every(Boolean)){ $("ans-status").textContent="সন, বোর্ড, মাদরাসার ধরন, শ্রেণী, কিতাব/বিষয়, উত্তরের ভাষা এবং জমা দেওয়ার পদ্ধতি—সব তথ্য নির্বাচন করুন।";return}if(!memberSession?.user?.id){$("ans-status").textContent="সদস্য হিসেবে লগইন করুন।";return}let b=e.submitter||$("answer-submission-form").querySelector('button[type="submit"]');let mode=$("ans-mode").value,submissionCreated=false,submissionSaved=false,uploadedPaths=[];if(mode==="typed"){const juzValues=[...document.querySelectorAll(".ans-item .ans-juz")].map(x=>x.value.trim()).filter(Boolean),normalizedJuz=juzValues.map(x=>x.replace(/\s+/g,"").replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).toLocaleLowerCase());if(!juzValues.length){$("ans-status").textContent="প্রতিটি প্রশ্নের জুয নির্বাচন করুন।";return}const incomplete=[...document.querySelectorAll(".ans-item")].some(x=>!x.querySelector(".ans-qno").value||!x.querySelector(".ans-juz").value||!x.querySelector(".ans-question").value.trim()||!qssAnswerEditor(x).replace(/<[^>]*>/g,"").trim());if(incomplete){$("ans-status").textContent="প্রতিটি অংশে প্রশ্ন নম্বর, জুয, প্রশ্ন ও উত্তর পূরণ করুন।";return}if(new Set(normalizedJuz).size!==normalizedJuz.length){$("ans-status").textContent="একই জুজ এই উত্তরপত্রে একাধিকবার দেওয়া হয়েছে। ভিন্ন জুজ নির্বাচন করুন।";return}$("ans-status").textContent="জমার আগে উত্তরপত্রের মিল যাচাই করা হচ্ছে...";let matches;try{matches=await Promise.all(juzValues.map(j=>checkAnswerSubmissionMatch(j,true)))}catch(matchError){$("ans-status").textContent="মিল যাচাই করা যায়নি: "+(matchError.message||"আবার চেষ্টা করুন");return}if(matches.some(x=>x.error)){$("ans-status").textContent="ম্যাচ যাচাই করা যায়নি। আবার চেষ্টা করুন।";return}if(matches.some(x=>x.full_uploaded)){$("ans-status").textContent="এই সন ও কিতাবের পূর্ণাঙ্গ উত্তরপত্র ইতিমধ্যে আপলোড করা হয়েছে। অন্য বিষয়ের উত্তর লিখুন।";return}if(matches.some(x=>x.juz_exists)){$("ans-status").textContent="এই সন, কিতাব ও জুজ-এর উত্তর ইতিমধ্যে তৈরি/জমা আছে। ডুপ্লিকেট জুজ বাদ দিয়ে ভিন্ন প্রশ্নের উত্তর দিন।";$("ans-match-status").textContent=$("ans-status").textContent;$("ans-match-status").style.color="#956600";return}}b.disabled=true;$("ans-status").textContent="উত্তরপত্র জমা হচ্ছে...";let pdf=$("ans-pdf").files[0],src=$("ans-source").files[0],profile={},existingDraft=null,id=null;try{if(mode==="typed"){profile=(await api("users","GET","select=name,member_code,mobile&user_id=eq."+memberSession.user.id+"&limit=1"))[0]||{};existingDraft=(await api("answer_submissions","GET","select=*&user_id=eq."+memberSession.user.id+"&status=eq.draft&limit=1"))[0]||null}id=existingDraft?.submission_id||crypto.randomUUID();if(mode==="files"&&(!pdf||!src))throw Error("PDF ও মূল ফাইল—দুটিই দিতে হবে।");if(mode==="files"&&((pdf.type!=="application/pdf"&&!pdf.name.toLowerCase().endsWith(".pdf"))||!["doc","docx","odt","zip"].includes((src.name.split(".").pop()||"").toLowerCase())||pdf.size>20*1024*1024||src.size>20*1024*1024))throw Error("PDF ও মূল ফাইলের ধরন সঠিক হতে হবে (PDF + DOC/DOCX/ODT/ZIP) এবং প্রতিটি ফাইল ২০ MB-এর মধ্যে হতে হবে।");let ppath=mode==="files"?memberSession.user.id+"/"+id+"/answer.pdf":null,spath=mode==="files"?memberSession.user.id+"/"+id+"/source."+((src.name.split(".").pop()||"file").replace(/[^a-z0-9]/gi,"")):null,body={submission_id:id,user_id:memberSession.user.id,exam_year:$("ans-year").value.trim(),board_name:$("ans-board").value,madrasa_gender:$("ans-gender").value,class_name:$("ans-class").value,subject_name:$("ans-subject").value,answer_type:$("ans-type").value,coverage_type:$("ans-coverage")?.value||null,submission_mode:mode,pdf_path:ppath,source_path:spath,status:"pending",author_name_snapshot:profile.name||memberSession.user.user_metadata?.name||"",author_member_code_snapshot:profile.member_code||"",author_mobile_snapshot:profile.mobile||""},fingerprintParts=[body.exam_year,body.board_name,body.madrasa_gender,body.class_name,body.subject_name,body.answer_type,body.coverage_type,mode],fingerprintFiles=mode==="files"?[await qssAnswerFileFingerprint(pdf),await qssAnswerFileFingerprint(src)]:[...document.querySelectorAll(".ans-item")].map(x=>[x.querySelector(".ans-qno").value.trim(),x.querySelector(".ans-juz").value.trim(),x.querySelector(".ans-question").value.trim(),qssAnswerEditor(x),x.querySelector(".ans-page").value.trim()]),submissionFingerprint=await qssAnswerSubmissionFingerprint([...fingerprintParts,fingerprintFiles]);body.submission_fingerprint=submissionFingerprint;let r=existingDraft?await fetch(SUPABASE_URL+"/rest/v1/answer_submissions?submission_id=eq."+id,{method:"PATCH",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({...body,status:"draft"})}):await fetch(SUPABASE_URL+"/rest/v1/answer_submissions?select=*",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":"application/json",Prefer:"return=representation"},body:JSON.stringify({...body,completed_at:new Date().toISOString()})}),d=await r.json();if(!r.ok)throw Error(d.message||"জমা হয়নি");submissionCreated=true;if(mode==="files"){for(let [file,path] of [[pdf,ppath],[src,spath]]){uploadedPaths.push(path);let u=await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+path,{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":file.type||"application/octet-stream","x-upsert":"false"},body:file});if(!u.ok)throw Error("ফাইল আপলোড ব্যর্থ: "+(await u.text()).slice(0,160))}}else{if(existingDraft)await api("answer_submission_items","DELETE","submission_id=eq."+id);let rows=[...document.querySelectorAll(".ans-item")].map((x,i)=>({submission_id:id,question_number:x.querySelector(".ans-qno").value.trim(),question_juz:x.querySelector(".ans-juz").value.trim(),question:x.querySelector(".ans-question").value.trim(),answer:qssAnswerEditor(x),reference_page:x.querySelector(".ans-page").value.trim()||null,sort_order:i+1}));if(!rows.length||rows.some(x=>!x.question_number||!x.question_juz||!x.question.trim()||!x.answer.replace(/<[^>]*>/g,"").trim()))throw Error("প্রশ্ন নম্বর, জুয, প্রশ্ন ও উত্তর—সবগুলো পূরণ করুন।");let u=await fetch(SUPABASE_URL+"/rest/v1/answer_submission_items",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":"application/json"},body:JSON.stringify(rows)});if(!u.ok)throw Error("উত্তর সংরক্ষণ ব্যর্থ: "+(await u.text()).slice(0,160))}submissionSaved=true;if(existingDraft){let done=await fetch(SUPABASE_URL+"/rest/v1/answer_submissions?submission_id=eq."+id,{method:"PATCH",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({status:"pending",completed_at:new Date().toISOString()})});if(!done.ok)throw Error("খসড়া চূড়ান্ত জমা হয়নি: "+(await done.text()).slice(0,180))}e.target.reset();window.qssActiveAnswerDraftId=null;$("ans-mode").dispatchEvent(new Event("change"));$("ans-status").textContent="উত্তরপত্র চূড়ান্তভাবে জমা হয়েছে। Admin যাচাইয়ের পর অবস্থা দেখাবে।";qssMemberPanelLoads.delete("answer-submission-area");await loadPublic()}catch(x){if(submissionCreated&&!submissionSaved){for(const path of uploadedPaths.reverse()){try{await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+path.split("/").map(encodeURIComponent).join("/"),{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token}})}catch(cleanupError){}}try{await fetch(SUPABASE_URL+"/rest/v1/answer_submissions?submission_id=eq."+id,{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+memberSession.access_token}})}catch(cleanupError){}}$("ans-status").textContent=(x?.code==="23505"||/answer_submissions_active_fingerprint_uidx/.test(x.message||""))?"একই তথ্য ও ফাইল আগে জমা হয়েছে। ডুপ্লিকেট জমা দেওয়া যাবে না।":x.message}finally{b.disabled=false}});
document.addEventListener("click",async e=>{let file=e.target.closest("[data-as-file]");if(file){try{let r=await fetch(SUPABASE_URL+"/storage/v1/object/sign/answer-submissions/"+file.dataset.asFile,{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:300})}),d=await r.json();if(!r.ok)throw Error("ফাইল লিংক তৈরি হয়নি");window.open(SUPABASE_URL+"/storage/v1"+d.signedURL,"_blank","noopener")}catch(x){alert(x.message)}return}let pr=e.target.closest("[data-as-print]");if(pr){let s=cache.answer_submissions.find(x=>x.submission_id===pr.dataset.asPrint),items=await api("answer_submission_items","GET","select=*&submission_id=eq."+pr.dataset.asPrint),w=window.open("","_blank");if(!w)throw Error("প্রিন্ট উইন্ডো খোলা যায়নি।");const bnDigits="০১২৩৪৫৬৭৮৯",questionNo=v=>{const raw=String(v??"").trim().replace(/[০-৯]/g,d=>String(bnDigits.indexOf(d)));const n=Number(raw);return Number.isFinite(n)?n:Number.MAX_SAFE_INTEGER};items=(items||[]).slice().sort((a,b)=>questionNo(a.question_number)-questionNo(b.question_number)||String(a.question_number||"").localeCompare(String(b.question_number||""),"bn",{numeric:true}));const author=s.author_name_snapshot||"সদস্য",memberCode=s.author_member_code_snapshot||"—",mobile=s.author_mobile_snapshot||"—",finished=s.completed_at?new Date(s.completed_at).toLocaleDateString("bn-BD"):"—",rtl=s.answer_type==="arabic";w.document.write('<!doctype html><html lang="bn"><head><meta charset="utf-8"><title>'+esc(s.subject_name)+'</title><style>*{box-sizing:border-box}html,body{font-family:"Noto Serif Bengali","Noto Naskh Arabic",serif;color:#111;font-size:12pt;line-height:1!important}body{margin:0;padding:0}table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border:1px solid #777;padding:6px}ul,ol{padding-inline-start:28px}h1{text-align:center;font-size:18pt;line-height:1!important;margin:0 0 8mm}.meta{text-align:center;border-bottom:1px solid #888;padding:0 0 5mm;margin:0 0 7mm;line-height:1!important}.q{break-inside:avoid;page-break-inside:avoid;margin:0 0 7mm}.q h3{font-size:13pt;line-height:1!important;margin:0 0 3mm}.answer{white-space:normal;text-align:justify;text-justify:inter-word;line-height:1!important;margin:0;unicode-bidi:plaintext}.answer p,.answer div,.answer li{ text-align:justify;text-justify:inter-word;line-height:1!important}.answer table{width:100%;border-collapse:collapse}.answer th,.answer td{border:1px solid #777;padding:6px}.answer-reference{line-height:1!important;margin:2mm 0 0;text-align:start}footer{position:fixed;bottom:-10mm;left:0;right:0;border-top:1px solid #777;padding-top:2mm;font-size:9pt;line-height:1!important;text-align:left}@page{size:A4;margin:16mm 18mm 20mm;@bottom-center{content:"পৃষ্ঠা " counter(page) " / " counter(pages) "  •  একাধিক পৃষ্ঠা হলে পরবর্তী পেজ দেখুন";font-size:9pt;line-height:1;font-family:serif}}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.qss-watermark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:0;pointer-events:none;opacity:.11}.qss-watermark img{width:92mm;height:92mm;object-fit:contain}body>*:not(.qss-watermark){position:relative;z-index:1}}.qss-watermark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:0;pointer-events:none;opacity:.11}.qss-watermark img{width:92mm;height:92mm;object-fit:contain}@media screen{body{max-width:174mm;margin:12mm auto;padding:12mm;box-shadow:0 0 8px #aaa}footer{position:static;margin-top:12mm}}</style></head><body><div class="qss-watermark" aria-hidden="true"><img src="/favicon.svg" alt=""></div><h1>'+esc(s.subject_name)+'</h1><div class="meta">সন: '+esc(s.exam_year)+' • বোর্ড: '+esc(s.board_name||"—")+' • জামাত: '+esc(s.class_name)+'</div>'+items.map(i=>'<section class="q"><h3>প্রশ্ন '+esc(i.question_number||"—")+' • জুজ '+esc(i.question_juz||"—")+'</h3><div class="question-text" dir="'+(rtl?"rtl":"ltr")+'">'+esc(i.question||"")+'</div><div class="answer" dir="'+(rtl?"rtl":"ltr")+'" style="direction:'+(rtl?"rtl":"ltr")+';text-align:justify;text-justify:inter-word">'+qssCleanAnswerHtml(i.answer)+'</div><p class="answer-reference" dir="'+(rtl?"rtl":"ltr")+'">রেফারেন্স: '+esc(i.reference_page||"—")+'</p></section>').join("")+'<footer>উত্তরপত্র প্রণয়ন: '+esc(author)+' • সদস্য আইডি: '+esc(memberCode)+' • মোবাইল: '+esc(mobile)+' • সম্পন্নের তারিখ: '+esc(finished)+'</footer></body></html>');w.document.close();w.focus();if(autoPrint)setTimeout(()=>w.print(),250);return}let li=e.target.closest("[data-listing-review]");if(li){try{await api("answer_marketplace_listings","PATCH","listing_id=eq."+li.dataset.listingReview,{status:li.dataset.state,reviewed_at:new Date().toISOString()});await loadAdmin()}catch(x){alert(x.message)}return}let pu=e.target.closest("[data-purchase-review]");if(pu){try{const req=(cache.answer_purchase_requests||[]).find(x=>x.request_id===pu.dataset.purchaseReview);if(!req)throw Error("অনুরোধ পাওয়া যায়নি");const rr=await fetch(SUPABASE_URL+"/rest/v1/rpc/admin_review_answer_purchase",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token,"Content-Type":"application/json"},body:JSON.stringify({p_request_id:req.request_id,p_approve:pu.dataset.state==="approved",p_note:null})});if(!rr.ok)throw Error((await rr.text()).slice(0,300));if(pu.dataset.state==="approved")await api("qss_member_demands","PATCH","user_id=eq."+encodeURIComponent(req.buyer_id)+"&listing_id=eq."+encodeURIComponent(req.listing_id),{status:"completed",completed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).catch(err=>console.warn("Demand completion update failed",err));await loadAdmin();alert(pu.dataset.state==="approved"?"পেমেন্ট অনুমোদিত। উত্তরপত্র ক্রেতার ড্যাশবোর্ডে যুক্ত হয়েছে।":"ক্রয় অনুরোধ বাতিল করা হয়েছে।")}catch(x){alert("অনুমোদন সম্পন্ন হয়নি: "+x.message)}return}let payout=e.target.closest("[data-payout-paid]");if(payout){const note=prompt("পরিশোধের ট্রানজ্যাকশন/রেফারেন্স (ঐচ্ছিক):")||null;try{await api("answer_seller_earnings","PATCH","earning_id=eq."+payout.dataset.payoutPaid,{payout_status:"paid",payout_note:note,paid_at:new Date().toISOString()});await loadAdmin()}catch(x){alert(x.message)}return}let b=e.target.closest("[data-as-review]");if(b)try{const row=(cache.answer_submissions||[]).find(x=>x.submission_id===b.dataset.asReview);await api("answer_submissions","PATCH","submission_id=eq."+b.dataset.asReview,{status:b.dataset.state,reviewed_at:new Date().toISOString(),reviewed_by:adminSession?.user?.id||null});if(b.dataset.state==="approved"&&row)await ensureQssVolumeForRecord("answer",row);await loadAdmin();if(b.dataset.state==="approved"&&row)await loadAdminPastPapers()}catch(x){alert(x.message)}});
$("member-login").addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter||e.target.querySelector('[type="submit"]'),status=$("member-login-status");if(btn.disabled)return;btn.disabled=true;const oldLabel=btn.textContent;btn.textContent="যাচাই হচ্ছে…";status.textContent="আপনার তথ্য যাচাই করা হচ্ছে…";const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);try{const r=await fetch(SUPABASE_URL+"/functions/v1/member-phone-login",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({mobile:qssNormalizePhoneDigits($("member-mobile").value),password:$("member-password").value}),signal:controller.signal});let data={};try{data=await r.json()}catch(_){throw Error("লগইন সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।")}if(!r.ok||!data.access_token)throw Error(data.error||"মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।");await activateMember(data);$("member-password").value="";status.textContent="লগইন সফল। ড্যাশবোর্ড খুলছে…";if(document.body.dataset.qssPage==="user")location.replace("/user_dashboard.html");}catch(err){status.textContent=err.name==="AbortError"?"লগইন সার্ভারে সাড়া পেতে দেরি হচ্ছে। ইন্টারনেট যাচাই করে আবার চেষ্টা করুন।":(err.message||"লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।")}finally{clearTimeout(timeout);btn.disabled=false;btn.textContent=oldLabel}});
$("member-logout").onclick=async()=>{const s=memberSession||adminSession;memberSession=null;adminSession=null;qssMemberPanelLoads.clear();localStorage.removeItem("qss_member_session");localStorage.removeItem("qss_admin_session");if(s)fetch(SUPABASE_URL+"/auth/v1/logout",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+s.access_token}}).catch(()=>{});setAdmin(false);setMember(false);cache={books:[],marhala:[],categories:[],questions:[],users:[],orders:[],payments:[],promo_codes:[],settings:[]};if(document.body.dataset.qssPage==="user-dashboard"){location.replace("/user.html#member-login");return}location.hash="#member-auth"};
$("question-form").addEventListener("submit",async e=>{e.preventDefault();if(!memberSession?.user?.id){$("question-status").textContent="প্রশ্ন জমা দিতে লগইন করুন।";return}const btn=e.submitter;btn.disabled=true;$("question-status").textContent="জমা হচ্ছে...";try{await api("questions","POST","",{user_id:memberSession.user.id,name:memberSession.user.user_metadata?.full_name||$("q-name").value.trim()||null,marhala:$("q-marhala").value||null,question:$("q-text").value.trim(),answer:null,status:"pending"});e.target.reset();$("question-status").textContent="প্রশ্ন জমা হয়েছে। আপনার ড্যাশবোর্ডে অবস্থা দেখতে পারবেন।";qssMemberPanelLoads.delete("my-questions");await loadMemberPanelData("#my-questions")}catch(err){$("question-status").textContent="জমা ব্যর্থ: "+err.message}finally{btn.disabled=false}});
$("refresh").onclick=()=>loadAdmin().catch(e=>showNotice(e.message));
$("audit-refresh").onclick=()=>loadAdmin().catch(e=>showNotice(e.message));
$("admin-notification-form").addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{if(!adminSession?.refresh_token)throw new Error("অ্যাডমিন সেশন পাওয়া যায়নি। আবার লগইন করুন।");const payload={p_title:$("admin-notification-title").value.trim(),p_message:$("admin-notification-message").value.trim(),p_member_code:$("admin-notification-member").value.trim()||null};const send=()=>fetch(SUPABASE_URL+"/rest/v1/rpc/qss_admin_send_notification",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+adminSession.access_token,"Content-Type":"application/json"},body:JSON.stringify(payload)});let response=await send();if(response.status===401){const refreshed=await refreshAdminSession();if(!refreshed)throw new Error("আপনার অ্যাডমিন সেশন মেয়াদোত্তীর্ণ। আবার লগইন করে চেষ্টা করুন।");response=await send()}const data=await response.json().catch(()=>({message:"সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি"}));if(!response.ok)throw new Error(data.message||data.hint||"নোটিফিকেশন পাঠানো যায়নি");$("admin-notification-status").textContent=Number(data).toLocaleString("bn-BD")+" জন সদস্যকে পাঠানো হয়েছে।";e.target.reset()}catch(err){$("admin-notification-status").textContent="পাঠানো যায়নি: "+err.message}finally{btn.disabled=false}});

$("reports-refresh").onclick=()=>loadAdmin().catch(e=>showNotice(e.message));
function qssExportCsv(filename,rows,columns){const safe=v=>{let s=String(v??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return s};const csv=[columns,...rows.map(r=>columns.map(k=>Array.isArray(r[k])?r[k].join(" | "):r[k]))].map(row=>row.map(v=>'"'+safe(v).replace(/"/g,'""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download=filename;a.click();URL.revokeObjectURL(a.href)}$("audit-csv").onclick=()=>qssExportCsv("qss-audit-logs.csv",cache.qss_audit_logs||[],["created_at","actor_id","actor_role","action","table_name","record_id","changed_fields"]);
$("reports-csv").onclick=()=>qssExportCsv("qss-download-history.csv",cache.qss_download_logs||[],["created_at","user_id","resource_type","resource_id","resource_label"]);
$("reports-print").onclick=()=>window.print();

$("practice-question-form").addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{await api("qss_practice_questions","POST","",{subject:$("practice-admin-subject").value.trim(),board:$("practice-admin-board").value.trim()||null,class_name:$("practice-admin-class").value.trim()||null,question_text:$("practice-admin-question").value.trim(),options:[0,1,2,3].map(i=>$("practice-option-"+i).value.trim()),correct_option:Number($("practice-correct").value),explanation:$("practice-admin-explanation").value.trim()||null,is_active:$("practice-active").checked,created_by:adminSession.user.id});e.target.reset();$("practice-save-status").textContent="প্রশ্ন সংরক্ষিত হয়েছে।";await loadAdmin()}catch(err){$("practice-save-status").textContent="সংরক্ষণ হয়নি: "+err.message}finally{btn.disabled=false}});
$("practice-start").onclick=()=>startQssPractice();
$("practice-submit").onclick=()=>submitQssPractice();
$("library-resource-form").addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{const url=$("library-url").value.trim(),file=$("library-file").files[0];if(!file&&!/^https?:\/\//i.test(url))throw new Error("একটি URL দিন অথবা ফাইল আপলোড করুন");let storagePath=null,externalUrl=null;if(file){if(file.size>25*1024*1024)throw new Error("ফাইল ২৫ MB-এর বেশি হতে পারবে না");const allowed=["application/pdf","application/epub+zip","audio/mpeg","audio/mp4","image/jpeg","image/png","image/webp"];if(!allowed.includes(file.type))throw new Error("এই ফাইলের ধরন সমর্থিত নয়");const safeName=file.name.replace(/[^\w.-]/g,"_"),path=crypto.randomUUID()+"-"+safeName;const upload=await fetch(SUPABASE_URL+"/storage/v1/object/qss-library/"+path,{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":file.type,"x-upsert":"false"},body:file});if(!upload.ok)throw new Error("ফাইল আপলোড হয়নি: "+(await upload.text()).slice(0,200));storagePath=path}else externalUrl=url;await api("qss_library_resources","POST","",{title:$("library-title").value.trim(),author:$("library-author").value.trim()||null,category:$("library-category").value.trim()||null,description:$("library-description").value.trim()||null,resource_type:$("library-type").value,external_url:externalUrl,storage_path:storagePath,is_active:$("library-active").checked,created_by:adminSession.user.id});e.target.reset();$("library-save-status").textContent="রিসোর্স ও ফাইল সংরক্ষিত হয়েছে।";await loadAdmin()}catch(err){$("library-save-status").textContent="সংরক্ষণ হয়নি: "+err.message}finally{btn.disabled=false}});
$("member-support-form").addEventListener("submit",async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{await api("qss_support_tickets","POST","",{user_id:memberSession.user.id,subject:$("support-subject").value.trim(),message:$("support-message").value.trim()});e.target.reset();$("support-status").textContent="সহায়তা অনুরোধ পাঠানো হয়েছে।";qssMemberPanelLoads.delete("member-support");await loadMemberPanelData("#member-support")}catch(err){$("support-status").textContent="পাঠানো যায়নি: "+err.message}finally{btn.disabled=false}});
document.addEventListener("click",async e=>{const fav=e.target.closest("[data-favorite-add]");if(fav){try{await api("qss_favorites","POST","",{user_id:memberSession.user.id,resource_type:fav.dataset.type,resource_id:fav.dataset.id});qssMemberPanelLoads.delete("member-favorites");await loadMemberPanelData("#member-favorites")}catch(err){alert(err.message.includes("duplicate")?"এটি আগে থেকেই সংরক্ষিত আছে":err.message)}return}const removeFav=e.target.closest("[data-favorite-remove]");if(removeFav){try{await api("qss_favorites","DELETE","favorite_id=eq."+removeFav.dataset.favoriteRemove);qssMemberPanelLoads.delete("member-favorites");await loadMemberPanelData("#member-favorites")}catch(err){alert(err.message)}return}const headerNotice=e.target.closest("[data-qss-header-notification]");if(headerNotice){const id=headerNotice.dataset.qssHeaderNotification,target=headerNotice.dataset.target||"#member-notifications";try{const row=(cache.qss_notifications||[]).find(n=>String(n.notification_id)===String(id))||(cache.qss_header_notifications||[]).find(n=>String(n.notification_id)===String(id));if(row&&!row.is_read){const activeUser=memberSession?.user||adminSession?.user;if(!activeUser?.id)throw Error("সেশন পাওয়া যায়নি");await api("qss_notifications","PATCH","notification_id=eq."+encodeURIComponent(id)+"&user_id=eq."+encodeURIComponent(activeUser.id),{is_read:true,read_at:new Date().toISOString()});row.is_read=true;row.read_at=new Date().toISOString();cache.qss_header_notifications=(cache.qss_header_notifications||[]).filter(n=>String(n.notification_id)!==String(id));qssRenderHeaderNotifications();if(typeof renderMemberNotifications==="function")renderMemberNotifications()}document.querySelectorAll("[data-qss-header-notification-list]").forEach(panel=>panel.hidden=true);document.querySelectorAll("[data-qss-notification-toggle]").forEach(toggleButton=>toggleButton.setAttribute("aria-expanded","false"));location.hash=target;}catch(err){alert("নোটিফিকেশন খোলা যায়নি: "+err.message)}return}const headerToggle=e.target.closest("[data-qss-notification-toggle]");if(headerToggle){const host=headerToggle.closest(".qss-dashboard-head-actions"),panel=host?.querySelector("[data-qss-header-notification-list]");if(panel){panel.hidden=!panel.hidden;headerToggle.setAttribute("aria-expanded",String(!panel.hidden))}return}const read=e.target.closest("[data-notification-read]");if(read){try{await api("qss_notifications","PATCH","notification_id=eq."+read.dataset.notificationRead,{is_read:true,read_at:new Date().toISOString()});await loadPublic()}catch(err){alert(err.message)}return}
const ticket=e.target.closest("[data-ticket-save]");if(ticket){try{const id=ticket.dataset.ticketSave,reply=document.querySelector('[data-ticket-reply="'+id+'"]').value,status=document.querySelector('[data-ticket-status="'+id+'"]').value;await api("qss_support_tickets","PATCH","ticket_id=eq."+id,{admin_reply:reply,status,updated_at:new Date().toISOString(),resolved_at:status==="resolved"?new Date().toISOString():null});await loadAdmin()}catch(err){alert("টিকিট আপডেট হয়নি: "+err.message)}return}
const toggle=e.target.closest("[data-library-toggle]");if(toggle){try{await api("qss_library_resources","PATCH","resource_id=eq."+toggle.dataset.libraryToggle,{is_active:toggle.dataset.active==="true",updated_at:new Date().toISOString()});await loadAdmin()}catch(err){alert(err.message)}return}
const pt=e.target.closest("[data-practice-toggle]");if(pt){try{await api("qss_practice_questions","PATCH","question_id=eq."+pt.dataset.practiceToggle,{is_active:pt.dataset.active==="true",updated_at:new Date().toISOString()});await loadAdmin()}catch(err){alert(err.message)}return}const pd=e.target.closest("[data-practice-delete]");if(pd&&confirm("প্রশ্নটি মুছে ফেলবেন?")){try{await api("qss_practice_questions","DELETE","question_id=eq."+pd.dataset.practiceDelete);await loadAdmin()}catch(err){alert(err.message)}return}const del=e.target.closest("[data-library-delete]");if(del&&confirm("এই রিসোর্সটি মুছে ফেলবেন?")){try{const item=(cache.qss_library_resources||[]).find(x=>x.resource_id===del.dataset.libraryDelete);if(item?.storage_path){const path=item.storage_path.split("/").map(encodeURIComponent).join("/");const rm=await fetch(SUPABASE_URL+"/storage/v1/object/qss-library/"+path,{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token()}});if(!rm.ok)throw new Error("Storage ফাইল মুছতে পারেনি")}await api("qss_library_resources","DELETE","resource_id=eq."+del.dataset.libraryDelete);await loadAdmin()}catch(err){alert(err.message)}return}
});
document.addEventListener("click",async e=>{const link=e.target.closest("a[data-qss-download]");if(link&&memberSession?.user?.id){const d=link.dataset;fetch(SUPABASE_URL+"/rest/v1/rpc/qss_log_download",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({p_resource_type:d.type,p_resource_id:d.id,p_resource_label:d.label||null})}).catch(()=>{})}});
$("public-book-search").oninput=renderPublic;$("public-marhala").onchange=renderPublic;$("library-search").oninput=renderPublicLibrary;
$("orders-csv").onclick=()=>{const cols=["order_id","user_id","book_id","order_date","payment_status","payment_method","transaction_id","amount","final_amount","delivery_status"];const safeCsv=v=>{const s=String(v??"");return /^[=+\-@\t\r]/.test(s)?"'"+s:s};const csv=[cols,...cache.orders.map(r=>cols.map(k=>r[k]))].map(row=>row.map(v=>'"'+safeCsv(v).replace(/"/g,'""')+'"').join(",")).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="qss-orders.csv";a.click();URL.revokeObjectURL(a.href)};
function syncMemberAuthView(){const box=$("member-auth"),hash=location.hash||(document.body.dataset.qssPage==="user"?"#member-login":"");box.classList.remove("auth-open","auth-register","auth-login");if(hash==="#member-register"){box.classList.add("auth-open","auth-register")}else if(hash==="#member-login"||hash==="#member-auth"){box.classList.add("auth-open","auth-login")}}
window.addEventListener("hashchange",syncMemberAuthView);
window.addEventListener("hashchange",()=>{if(!adminSession)return;if(isSuperAdmin()&&location.hash==="#manage-admins"){loadEligibleMembers();loadAdminAccounts();}if(location.hash==="#manage-reports")renderAdminReports();});window.addEventListener("hashchange",()=>{if(location.hash==="#manage-invoices"&&adminSession?.user?.id)setTimeout(()=>loadAdminInvoices(),0)});syncMemberAuthView();
$("theme-toggle").onclick=()=>{document.body.classList.toggle("dark")};
syncAdminLoginVisibility();
restore().then(()=>setTimeout(syncDashboardFeature,0)).catch(e=>{console.error(e);$("sync-status").textContent="ডেটা লোড হয়নি: "+e.message});

function syncDashboardFeature(){
 const member=document.getElementById("member-dashboard"),admin=document.getElementById("admin-area");
 if(document.body.classList.contains("is-admin")&&admin&&!admin.classList.contains("hidden")){
  let target=location.hash?document.getElementById(decodeURIComponent(location.hash.slice(1))):null;
  let chosen=target?.closest(".admin-panel");
  if(!chosen||!admin.contains(chosen))chosen=admin.querySelector("#admin-summary")||admin.querySelector(".admin-panel");
  const needed=adminPermissionForPanel[chosen?.id];
  if((needed&&!hasAdminPermission(needed))||(chosen?.hasAttribute("data-super-admin-only")&&!isSuperAdmin()))chosen=admin.querySelector("#admin-summary");
  admin.querySelectorAll(".admin-panel").forEach(x=>{const perm=adminPermissionForPanel[x.id],blocked=(perm&&!hasAdminPermission(perm))||(x.hasAttribute("data-super-admin-only")&&!isSuperAdmin()),selected=x===chosen&&!blocked;x.classList.toggle("hidden",!!blocked);x.classList.toggle("dashboard-section-hidden",!selected);x.style.setProperty("display",selected?"block":"none","important");});
  admin.querySelectorAll(".admin-shortcuts a").forEach(a=>{const id=(a.getAttribute("href")||"").slice(1),perm=adminPermissionForPanel[id],locked=(perm&&!hasAdminPermission(perm))||(a.hasAttribute("data-super-admin-only")&&!isSuperAdmin());a.classList.toggle("hidden",!!locked);a.classList.toggle("active",!!chosen&&a.getAttribute("href")==="#"+chosen.id)});
  const nav=admin.querySelector(".admin-navigation");
  const isOverview=chosen?.id==="admin-summary";
  if(nav){nav.classList.toggle("hidden",!isOverview);nav.style.setProperty("display",isOverview?"block":"none","important");}
  admin.classList.toggle("admin-menu-collapsed",!isOverview);
  let back=chosen?.querySelector(":scope > .admin-feature-back");
  if(!isOverview&&chosen){
   if(!back){
    back=document.createElement("button");
    back.type="button";
    back.className="btn btn-soft btn-small admin-feature-back";
    back.textContent="← ড্যাশবোর্ডে ফিরুন";
    back.setAttribute("aria-label","অ্যাডমিন ড্যাশবোর্ডে ফিরে যান");
    back.addEventListener("click",()=>{
     history.pushState(null,"",location.pathname+location.search+"#admin-summary");
     syncDashboardFeature();
     window.scrollTo({top:0,behavior:"smooth"});
    });
    chosen.insertBefore(back,chosen.firstChild);
   }
  }
  if(chosen&&location.hash!=="#"+chosen.id)history.replaceState(null,"","#"+chosen.id);
  return;
 }
 if(!member||!document.body.classList.contains("is-member"))return;
 const home=member.querySelector("#member-feature-home");
 const summary=member.querySelector("#member-summary");
 const excluded=new Set(["member-summary","member-feature-home"]);
 const features=[...member.children].filter(el=>(el.tagName==="SECTION"||el.id==="my-questions")&&!excluded.has(el.id));
 const raw=location.hash?document.getElementById(decodeURIComponent(location.hash.slice(1))):null;
 let chosen=null;
 if(raw&&member.contains(raw)){
  chosen=features.find(el=>el===raw||el.contains(raw))||null;
 }
 const isHome=!chosen;
 member.classList.toggle("member-feature-active",!isHome);
 const sticky=member.querySelector(".member-dashboard-sticky");
 if(sticky)sticky.classList.toggle("hidden",!isHome);
 if(home)home.classList.toggle("hidden",!isHome);
 if(summary)summary.classList.toggle("hidden",!isHome);
 // Hide every dashboard child except the fixed identity header, home grid, and the one selected feature.
 [...member.children].forEach(el=>{
  if(el===sticky||el===home||(isHome&&el.classList.contains("member-dashboard-nav"))){if(el.classList.contains("member-dashboard-nav")){el.classList.remove("hidden");el.style.setProperty("display","block","important");}return;}
  const visible=!isHome&&el===chosen;
  el.classList.toggle("hidden",!visible);
  el.style.setProperty("display",visible?"block":"none","important");
 });
 member.querySelectorAll(".member-feature-tile").forEach(a=>{
  const active=!!chosen&&a.getAttribute("href")==="#"+chosen.id;
  a.classList.toggle("active",active);
  a.setAttribute("aria-current",active?"page":"false");
 });
 if(chosen){
  let actions=chosen.querySelector(":scope > .member-feature-actions");
  if(!actions){
   actions=document.createElement("div");
   actions.className="member-feature-actions";
   chosen.insertBefore(actions,chosen.firstChild);
  }
  let back=actions.querySelector(".member-feature-back");
  if(!back){
   back=document.createElement("button");
   back.type="button";
   back.className="btn btn-soft btn-small member-feature-back";
   back.textContent="← ড্যাশবোর্ডে ফিরুন";
   back.setAttribute("aria-label","ড্যাশবোর্ডে ফিরে যান");
   back.addEventListener("click",()=>{
    history.pushState(null,"",location.pathname+location.search);
    syncDashboardFeature();
    window.scrollTo({top:0,behavior:"smooth"});
   });
   actions.appendChild(back);
  }
 }
}
document.addEventListener("change",async e=>{if(e.target?.id==="member-avatar-file"&&e.target.files?.[0]){const input=e.target;try{await uploadMemberAvatar(input.files[0])}catch(err){alert(err.message);input.value=""}}});
window.addEventListener("hashchange",()=>setTimeout(syncDashboardFeature,0));
window.addEventListener("hashchange",()=>{if(memberSession?.user?.id)setTimeout(()=>loadMemberPanelData(location.hash),0)});
window.addEventListener("popstate",()=>setTimeout(syncDashboardFeature,0));

;

if("serviceWorker" in navigator){const registerQssServiceWorker=()=>navigator.serviceWorker.register("/sw.js").catch(err=>console.warn("QSS offline shell unavailable",err));if(document.readyState==="complete")registerQssServiceWorker();else window.addEventListener("load",registerQssServiceWorker,{once:true});}
let qssInstallPrompt=null;
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();qssInstallPrompt=event;const b=document.getElementById("pwa-install");if(b)b.hidden=false});
window.addEventListener("appinstalled",()=>{qssInstallPrompt=null;const b=document.getElementById("pwa-install");if(b)b.hidden=true});
const bindQssInstallButton=()=>{const b=document.getElementById("pwa-install");if(b)b.addEventListener("click",async()=>{if(!qssInstallPrompt)return;await qssInstallPrompt.prompt();await qssInstallPrompt.userChoice;qssInstallPrompt=null;b.hidden=true})};if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",bindQssInstallButton,{once:true});else bindQssInstallButton();

;

/* QSS notification sound and browser alerts */
(()=>{
 const SOUND_KEY="qss_notification_sound_enabled",BROWSER_KEY="qss_notification_browser_enabled";
 let baselineReady=false,lastSeen=new Set(),pollBusy=false,audioCtx=null;
 const enabled=()=>localStorage.getItem(SOUND_KEY)==="true";
 function tone(){
  if(!enabled())return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
   audioCtx=audioCtx||new C();if(audioCtx.state==="suspended")audioCtx.resume();
   const now=audioCtx.currentTime;
   [880,1175].forEach((freq,i)=>{const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type="sine";osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,now+i*.16);gain.gain.exponentialRampToValueAtTime(.12,now+i*.16+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+i*.16+.22);osc.connect(gain);gain.connect(audioCtx.destination);osc.start(now+i*.16);osc.stop(now+i*.16+.24);});
  }catch(e){}
 }
 function controls(){
  const host=document.getElementById("member-notifications");if(!host||document.getElementById("qss-notification-controls"))return;
  const wrap=document.createElement("div");wrap.id="qss-notification-controls";wrap.className="toolbar";wrap.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0";
  wrap.innerHTML='<button type="button" class="btn btn-soft btn-small" id="qss-sound-toggle"></button><button type="button" class="btn btn-soft btn-small" id="qss-browser-toggle"></button><span class="sub" style="align-self:center">নতুন নোটিফিকেশন এলে সতর্ক করবে</span>';
  const list=document.getElementById("member-notification-list");host.insertBefore(wrap,list||null);
  const soundBtn=document.getElementById("qss-sound-toggle"),browserBtn=document.getElementById("qss-browser-toggle");
  const paint=()=>{soundBtn.textContent=enabled()?"🔊 সাউন্ড চালু আছে":"🔇 সাউন্ড বন্ধ আছে";browserBtn.textContent=localStorage.getItem(BROWSER_KEY)==="true"?"🔔 ব্রাউজার অ্যালার্ট চালু আছে":"🔔 ব্রাউজার অ্যালার্ট চালু করুন";};paint();
  soundBtn.addEventListener("click",async()=>{try{const C=window.AudioContext||window.webkitAudioContext;if(!C){alert("এই ব্রাউজারে সাউন্ড সমর্থিত নয়");return;}audioCtx=audioCtx||new C();if(audioCtx.state==="suspended")await audioCtx.resume();localStorage.setItem(SOUND_KEY,enabled()?"false":"true");if(enabled())tone();paint();}catch(e){alert("সাউন্ড চালু করা যায়নি");}});
  browserBtn.addEventListener("click",async()=>{if(!("Notification"in window)){alert("এই ব্রাউজারে নোটিফিকেশন সমর্থিত নয়");return;}try{const p=Notification.permission==="granted"?"granted":await Notification.requestPermission();if(p==="granted")localStorage.setItem(BROWSER_KEY,"true");paint();}catch(e){alert("ব্রাউজার নোটিফিকেশনের অনুমতি পাওয়া যায়নি");}});
 }
 function browserAlert(n){if(localStorage.getItem(BROWSER_KEY)!=="true"||!("Notification"in window)||Notification.permission!=="granted"||!document.hidden)return;try{new Notification(n.title||"QSS — নতুন নোটিফিকেশন",{body:n.message||"আপনার জন্য নতুন নোটিফিকেশন এসেছে",tag:"qss-"+n.notification_id});}catch(e){}}
 async function poll(){const activeUser=memberSession?.user||adminSession?.user;if(pollBusy||!activeUser?.id)return;pollBusy=true;try{
  const rows=await api("qss_notifications","GET","select=notification_id,title,message,notification_type,related_table,related_id,created_at,is_read&is_read=eq.false&user_id=eq."+encodeURIComponent(activeUser.id)+"&order=created_at.desc&limit=1000");
  if(!Array.isArray(rows))return;
  if(!baselineReady){lastSeen=new Set(rows.map(n=>String(n.notification_id)));baselineReady=true;}
  const fresh=rows.filter(n=>n.notification_id!=null&&!lastSeen.has(String(n.notification_id)));fresh.forEach(n=>lastSeen.add(String(n.notification_id)));if(fresh.length){tone();browserAlert(fresh[0]);}
  cache.qss_header_notifications=rows;cache.qss_notifications=[...rows,...(cache.qss_notifications||[]).filter(n=>!rows.some(r=>String(r.notification_id)===String(n.notification_id)))];if(typeof renderMemberNotifications==="function")renderMemberNotifications();qssRenderHeaderNotifications();
 }catch(e){}finally{pollBusy=false;}}
 function tick(){controls();poll();}
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",controls,{once:true});else controls();window.addEventListener("focus",()=>{if(memberSession?.user?.id||adminSession?.user?.id)poll();});setInterval(tick,18000);setTimeout(tick,1800);
})();

;

/* QSS route controller: one route, one visible feature at a time. */
(()=>{
 const apply=()=>{
  const b=document.body,hash=decodeURIComponent(location.hash||"");
  const auth=document.getElementById("member-auth"),admin=document.getElementById("admin"),home=document.getElementById("home");
  b.classList.remove("qss-route-auth","qss-route-admin","qss-route-feature");
  document.querySelectorAll("#home .qss-active-feature").forEach(el=>el.classList.remove("qss-active-feature"));
  if(b.classList.contains("is-member")||b.classList.contains("is-admin"))return;
  if(["#member-register","#member-login","#member-auth"].includes(hash)||(b.dataset.qssPage==="user"&&!b.classList.contains("is-member"))){
   b.classList.add("qss-route-auth");
   if(auth){auth.classList.add("auth-open");auth.classList.toggle("auth-register",hash==="#member-register");auth.classList.toggle("auth-login",hash!=="#member-register");}
   if(admin)admin.classList.add("hidden");
   return;
  }
  if(hash==="#admin"||(b.dataset.qssPage==="admin"&&!b.classList.contains("is-admin"))){
   b.classList.add("qss-route-admin");
   if(admin){admin.classList.remove("hidden");admin.style.setProperty("display","block","important");}
   if(auth)auth.classList.remove("auth-open","auth-register","auth-login");
   return;
  }
  if(auth)auth.classList.remove("auth-open","auth-register","auth-login");
  if(admin){admin.classList.add("hidden");admin.style.removeProperty("display");}
  const feature=hash.length>1?document.getElementById(hash.slice(1)):null;
  if(feature&&home&&home.contains(feature)&&feature.classList.contains("public-feature")){
   b.classList.add("qss-route-feature");
   feature.classList.add("qss-active-feature");
  }
 };
 window.addEventListener("hashchange",apply);
 window.addEventListener("pageshow",apply);
 document.addEventListener("DOMContentLoaded",apply,{once:true});
 if(document.readyState!=="loading")apply();
})();

async function qssPastPaperAction(data){
 const fd=new FormData();for(const [k,v] of Object.entries(data))fd.append(k,v);
 const r=await fetch(SUPABASE_URL+"/functions/v1/qss-past-papers",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token()},body:fd});
 const out=await r.json().catch(()=>({error:"সার্ভারের উত্তর পাওয়া যায়নি"}));if(!r.ok||out.error)throw Error(out.error||"অনুরোধ ব্যর্থ");return out;
}
let qssPastPapers=[],qssPastVolumes=[],qssPastVolumeItems=[];
let qssPastUploadClasses=[],qssPastUploadSubjects=[];
function populateAdminVolumeFormOptions(){
 const boards=(cache.paper_boards||[]).filter(x=>x.is_active!==false).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const options='<option value="">বোর্ড নির্বাচন করুন</option>'+boards.map(x=>'<option value="'+esc(x.board_name)+'">'+esc(x.board_name)+'</option>').join("");
 const pastBoard=$("past-admin-board"),oldPast=pastBoard?.value;
 if(pastBoard){pastBoard.innerHTML=options;if(boards.some(x=>x.board_name===oldPast))pastBoard.value=oldPast;updatePastUploadClasses();}
 document.querySelectorAll("[data-volume-create]").forEach(form=>{
  const board=form.elements.board_name;if(!board)return;
  const old=board.value;board.innerHTML=options;if(boards.some(x=>x.board_name===old))board.value=old;
  updateQssVolumeClassOptions(form);
 });
}
function updatePastUploadClasses(){
 const board=$("past-admin-board"),gender=$("past-admin-gender"),cls=$("past-admin-class"),sub=$("past-admin-subject");if(!board||!cls||!sub)return;
 const old=cls.value,rows=qssPastUploadClasses.filter(x=>x.board_name===board.value&&x.is_active&&(!gender.value||x.madrasa_gender===gender.value)).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 const names=[...new Set(rows.map(x=>x.class_name))];cls.innerHTML='<option value="">'+(names.length?"শ্রেণি নির্বাচন করুন":"এই বোর্ডে শ্রেণি যোগ করা হয়নি")+'</option>'+names.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");cls.disabled=!board.value||!names.length;if(names.includes(old))cls.value=old;updatePastUploadSubjects();
}
function updatePastUploadSubjects(){
 const board=$("past-admin-board"),gender=$("past-admin-gender"),cls=$("past-admin-class"),sub=$("past-admin-subject");if(!board||!gender||!cls||!sub)return;
 const old=sub.value,rows=qssPastUploadSubjects.filter(x=>x.board===board.value&&x.class_name===cls.value&&x.is_active&&(!gender.value||x.madrasa_gender===gender.value));
 const names=[...new Set(rows.map(x=>x.subject_name))].sort((a,b)=>a.localeCompare(b,"bn"));sub.innerHTML='<option value="">'+(names.length?"বিষয় নির্বাচন করুন":"এই শ্রেণিতে বিষয় যোগ করা হয়নি")+'</option>'+names.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");sub.disabled=!cls.value||!names.length;if(names.includes(old))sub.value=old;
}
document.addEventListener("change",e=>{if(e.target.id==="past-admin-board"||e.target.id==="past-admin-gender")updatePastUploadClasses();if(e.target.id==="past-admin-class")updatePastUploadSubjects();const qIds=["qvol-year","qvol-board","qvol-gender","qvol-class"],aIds=["avol-year","avol-board","avol-gender","avol-class"];if(qIds.includes(e.target.id)){const i=qIds.indexOf(e.target.id);qIds.slice(i+1).forEach(id=>{if($(id))$(id).value="";});if(i<qIds.length-1&&$("qvol-subject-options"))$("qvol-subject-options").innerHTML="";renderPastVolumes();}if(aIds.includes(e.target.id)){const i=aIds.indexOf(e.target.id);aIds.slice(i+1).forEach(id=>{if($(id))$(id).value="";});renderPastVolumes();}if(e.target.id==="avol-subject")renderPastVolumes();if(e.target.closest&&e.target.closest("#qvol-subject-options"))renderPastVolumes();});
function renderAnswerSubmissionYears(){
 const el=$("ans-year");if(!el)return;
 const old=el.value;
 const years=[...new Set([
  ...(qssPastPapers||[]).map(x=>x.exam_year),
  ...(qssPastVolumes||[]).map(x=>x.exam_year),
  ...(cache.qss_paper_orders||[]).map(x=>x.exam_year),
  ...(cache.answer_submissions||[]).map(x=>x.exam_year)
 ].map(x=>String(x||"").trim()).filter(Boolean))].sort((a,b)=>b.localeCompare(a,"en",{numeric:true}));
 el.innerHTML='<option value="">'+(years.length?"সন নির্বাচন করুন":"অ্যাডমিন এখনো কোনো শিক্ষাবর্ষ যোগ করেননি")+'</option>'+years.map(y=>'<option value="'+esc(y)+'">'+esc(y)+'</option>').join("");
 if(years.includes(old))el.value=old;
 el.disabled=!years.length;
 syncAnswerSubmissionGate();
}
function renderPastPaperFilters(){
 const fields=[["past-year","শিক্ষাবর্ষ নির্বাচন করুন",x=>x.exam_year],["past-board","বোর্ড নির্বাচন করুন",x=>x.board_name],["past-gender","মাদরাসার ধরন নির্বাচন করুন",x=>x.madrasa_gender],["past-class","শ্রেণি / জামাত নির্বাচন করুন",x=>x.class_name],["past-subject","বিষয় / কিতাব নির্বাচন করুন",x=>x.subject_name]];
 let eligible=qssPastPapers.filter(x=>x.is_published),selected={};
 fields.forEach(([id,placeholder,get])=>{const el=$(id);if(!el)return;const old=el.value,values=[...new Set(eligible.map(x=>String(get(x)||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));el.innerHTML='<option value="">'+placeholder+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v==="male"?"ছাত্র":v==="female"?"ছাত্রী":v)+'</option>').join("");selected[id]=values.includes(old)?old:"";el.value=selected[id];if(selected[id])eligible=eligible.filter(x=>String(get(x)||"").trim()===selected[id]);});
}
function renderPastPaperList(){
 const el=$("past-paper-list");if(!el)return;
 const fields=[["past-year",x=>x.exam_year],["past-board",x=>x.board_name],["past-gender",x=>x.madrasa_gender],["past-class",x=>x.class_name],["past-subject",x=>x.subject_name]];
 const selected=Object.fromEntries(fields.map(([id])=>[id,$(id)?.value||""]));
 if(!fields.every(([id])=>selected[id])){el.innerHTML='<div class="empty">প্রশ্নপত্র দেখতে শিক্ষাবর্ষ, বোর্ড, মাদরাসার ধরন, শ্রেণি/জামাত ও বিষয়—সবগুলো ফিল্টার নির্বাচন করুন।</div>';return;}
 const rows=qssPastPapers.filter(x=>x.is_published&&fields.every(([id,get])=>String(get(x)||"").trim()===selected[id]));
 el.innerHTML=rows.length?'<div class="qss-volume-table-wrap"><table class="qss-volume-table"><thead><tr><th>সন</th><th>বোর্ড</th><th>জামাত</th><th>কিতাব / বিষয়</th><th>মূল্য</th><th>PDF / ক্রয়</th></tr></thead><tbody>'+rows.map(p=>'<tr><td>'+esc(p.exam_year||"—")+'</td><td>'+esc(p.board_name||"—")+'</td><td>'+esc(p.class_name||"—")+'</td><td>'+esc(p.subject_name||p.title||"—")+'</td><td>'+(Number(p.price)>0?'৳'+Number(p.price).toLocaleString("bn-BD"):'ফ্রি')+'</td><td>'+(Number(p.price)>0?'<div class="qss-inline-purchase"><select data-pay-method="'+p.paper_id+'"><option value="">পেমেন্ট মাধ্যম</option><option>bKash</option><option>Nagad</option><option>Rocket</option><option>Bank</option></select><input data-pay-trx="'+p.paper_id+'" placeholder="TrxID"><button class="btn btn-primary btn-small" data-past-buy="'+p.paper_id+'">ক্রয়</button></div>':'<button type="button" class="qss-pdf-icon-btn" data-past-open="'+p.paper_id+'">📄 PDF দেখুন</button>')+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">নির্বাচিত শ্রেণি ও অন্যান্য ফিল্টারে কোনো প্রকাশিত প্রশ্নপত্র পাওয়া যায়নি।</div>';qssEnhanceTables(el);
}

function renderPastVolumes(){
 const setOptions=(id,values,placeholder)=>{const el=$(id);if(!el)return;const old=el.value;el.innerHTML='<option value="">'+placeholder+'</option>'+values.map(v=>'<option value="'+esc(v)+'">'+esc(v==="male"?"ছাত্র":v==="female"?"ছাত্রী":v)+'</option>').join("");el.value=values.includes(old)?old:"";};
 const questionVolumes=qssPastVolumes.filter(v=>v.is_published&&v.volume_type==="question");
 const joined=[];qssPastVolumeItems.forEach(item=>{const volume=questionVolumes.find(v=>String(v.volume_id)===String(item.volume_id));const paper=qssPastPapers.find(p=>String(p.paper_id)===String(item.paper_id)&&p.is_published);if(volume&&paper)joined.push({volume,paper})});
 const uniqueRows=[...new Map(joined.map(x=>[String(x.volume.volume_id)+":"+String(x.paper.paper_id),x])).values()];
 const qFields=[["qvol-year","সন নির্বাচন করুন",x=>x.paper.exam_year],["qvol-board","বোর্ড নির্বাচন করুন",x=>x.paper.board_name],["qvol-gender","মাদরাসার ধরন নির্বাচন করুন",x=>x.volume.madrasa_gender||x.paper.madrasa_gender],["qvol-class","জামাত নির্বাচন করুন",x=>x.paper.class_name]];
 let qEligible=uniqueRows.slice(),qSelected={};
 qFields.forEach(([id,placeholder,get])=>{const values=[...new Set(qEligible.map(get).map(v=>String(v||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));setOptions(id,values,placeholder);qSelected[id]=$(id)?.value||"";if(qSelected[id])qEligible=qEligible.filter(x=>String(get(x)||"").trim()===qSelected[id]);});
 const subjectOptions=[...new Set(qEligible.map(x=>x.paper.subject_name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));
 const subjectBox=$("qvol-subject-options");
 if(subjectBox){const previouslySelected=[...subjectBox.querySelectorAll('input:checked')].map(input=>input.value);subjectBox.innerHTML=subjectOptions.length?subjectOptions.map(name=>'<label class="qvol-subject-choice"><input type="checkbox" value="'+esc(name)+'" '+(previouslySelected.includes(name)?'checked':'')+'><span>'+esc(name)+'</span></label>').join(""):'<span class="sub">আগের ফিল্টার নির্বাচন করলে কিতাব দেখা যাবে।</span>';}
 const qSubjects=[...(subjectBox?.querySelectorAll('input:checked')||[])].map(input=>input.value),qReady=["qvol-year","qvol-board","qvol-class"].every(id=>!!$(id)?.value);
 const qRows=qReady?uniqueRows.filter(x=>qFields.every(([id,,get])=>!$(id)?.value||String(get(x)||"").trim()===$(id).value)&&(!qSubjects.length||qSubjects.includes(x.paper.subject_name))):[];
 const qEl=$("question-volume-list");
 if(qEl){if(!qReady)qEl.innerHTML='<div class="empty">প্রশ্নপত্র দেখতে সন, বোর্ড ও জামাত নির্বাচন করুন। মাদরাসার ধরন ও কিতাব চাইলে অতিরিক্তভাবে বাছাই করতে পারবেন।</div>';else if(!qRows.length)qEl.innerHTML='<div class="empty">নির্বাচিত শ্রেণি ও ফিল্টারে কোনো প্রকাশিত প্রশ্নপত্র পাওয়া যায়নি।</div>';else qEl.innerHTML='<div class="qss-volume-table-wrap"><table class="qss-volume-table"><thead><tr><th>সন</th><th>বোর্ড</th><th>শ্রেণী</th><th>বিষয়</th><th>PDF / কিতাব কোড</th></tr></thead><tbody>'+qRows.map(({volume,paper})=>'<tr><td>'+esc(paper.exam_year)+'</td><td>'+esc(paper.board_name||"—")+'</td><td>'+esc(paper.class_name)+'</td><td>'+esc(paper.subject_name)+'</td><td><button type="button" class="qss-pdf-icon-btn" title="অনুমতি যাচাই করে PDF খুলুন" aria-label="PDF খুলুন" data-volume-paper-open="'+esc(volume.volume_id)+'" data-paper-title="'+esc(paper.title||paper.subject_name)+'">📄 <span>PDF খুলুন</span></button></td></tr>').join("")+'</tbody></table></div>';qssEnhanceTables(qEl);}
 const answerVolumes=qssPastVolumes.filter(v=>v.is_published&&v.volume_type==="answer"&&String(v.subject_name||"").trim());
 const aFields=[["avol-year","সন নির্বাচন করুন",v=>v.exam_year],["avol-board","বোর্ড নির্বাচন করুন",v=>v.board_name],["avol-gender","মাদরাসার ধরন নির্বাচন করুন",v=>v.madrasa_gender],["avol-class","জামাত নির্বাচন করুন",v=>v.class_name],["avol-subject","বিষয় / কিতাব নির্বাচন করুন",v=>v.subject_name]];
 let aEligible=answerVolumes.slice(),aSelected={};
 aFields.forEach(([id,placeholder,get])=>{const values=[...new Set(aEligible.map(v=>String(get(v)||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));setOptions(id,values,placeholder);aSelected[id]=$(id)?.value||"";if(aSelected[id])aEligible=aEligible.filter(v=>String(get(v)||"").trim()===aSelected[id]);});
 const aReady=["avol-year","avol-board","avol-class"].every(id=>!!$(id)?.value),answerRows=aReady?answerVolumes.filter(v=>aFields.every(([id,,get])=>!$(id)?.value||String(get(v)||"").trim()===$(id).value)):[];
 const answerEl=$("answer-volume-list");
 if(answerEl){if(!aReady)answerEl.innerHTML='<div class="empty">উত্তরপত্র দেখতে সন, বোর্ড ও জামাত নির্বাচন করুন। মাদরাসার ধরন ও বিষয় চাইলে অতিরিক্তভাবে বাছাই করতে পারবেন।</div>';else answerEl.innerHTML=answerRows.length?'<div class="qss-volume-table-wrap"><table class="qss-volume-table"><thead><tr><th>সন</th><th>বোর্ড</th><th>জামাত</th><th>বিষয়</th><th>ভলিউম</th><th>মূল্য</th><th>অবস্থা / কার্যক্রম</th></tr></thead><tbody>'+answerRows.map(v=>'<tr><td>'+esc(v.exam_year||"—")+'</td><td>'+esc(v.board_name||"—")+'</td><td>'+esc(v.class_name||"—")+'</td><td>'+esc(v.subject_name||"—")+'</td><td>'+esc(v.title||"উত্তরপত্র ভলিউম")+'</td><td>'+(Number(v.price)>0?'৳'+Number(v.price).toLocaleString("bn-BD"):'ফ্রি')+'</td><td>'+(Number(v.price)>0?'<div class="qss-inline-purchase"><select data-vol-method="'+v.volume_id+'"><option value="">পেমেন্ট মাধ্যম</option><option>bKash</option><option>Nagad</option><option>Rocket</option><option>Bank</option></select><input data-vol-trx="'+v.volume_id+'" placeholder="TrxID"><button class="btn btn-primary btn-small" data-volume-buy="'+v.volume_id+'">ক্রয়</button></div>':'<span class="qss-status-pill published">প্রকাশিত</span> <button class="qss-pdf-icon-btn" data-volume-open="'+v.volume_id+'">📄 ভলিউম খুলুন</button>')+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">নির্বাচিত শ্রেণি ও ফিল্টারে কোনো উত্তরপত্র ভলিউম পাওয়া যায়নি।</div>';qssEnhanceTables(answerEl);}
}

async function loadPastPapers(){
 try{
  qssPastPapers=await api("qss_past_papers","GET","select=*&is_published=eq.true&order=exam_year.desc,class_name.asc,subject_name.asc");
  qssPastVolumes=await api("qss_paper_volumes","GET","select=*&is_published=eq.true&order=exam_year.desc,class_name.asc");
  qssPastVolumeItems=await api("qss_paper_volume_items","GET","select=*");
  renderPastPaperFilters();renderPastPaperList();renderPastVolumes();renderAnswerSubmissionYears();
 }catch(e){$("past-paper-list").innerHTML='<div class="empty">প্রশ্নপত্র লোড হয়নি: '+esc(e.message)+'</div>'}
}
async function loadAdminPastPapers(){
 if(!hasAdminPermission("past_papers"))return;
 const settled=await Promise.allSettled([
  api("qss_past_papers","GET","select=*&order=created_at.desc"),
  api("qss_paper_purchases","GET","select=*&order=created_at.desc"),
  api("qss_paper_volumes","GET","select=*&order=exam_year.desc,class_name.asc"),
  api("qss_volume_purchases","GET","select=*&order=created_at.desc")
 ]);
 const data=settled.map(x=>x.status==="fulfilled"?(x.value||[]):[]);
 const errors=settled.map(x=>x.status==="rejected"?x.reason:null);
 const [papers,purchases,volumes,volumePurchases]=data;
 qssPastPapers=papers;qssPastVolumes=volumes;
 const showLoadError=(id,error,label)=>{const el=$(id);if(el&&error)el.innerHTML='<div class="empty">'+esc(label)+' লোড হয়নি: '+esc(error.message||String(error))+'</div>';};
 showLoadError("admin-past-paper-list",errors[0],"প্রশ্নপত্র");
 if(!errors[0])$("admin-past-paper-list").innerHTML=papers.length?'<div class="qss-admin-table-wrap"><table class="qss-admin-data-table qss-past-paper-table"><thead><tr><th>শিক্ষাবর্ষ</th><th>বোর্ড</th><th>শ্রেণি</th><th>বিষয়</th><th>মূল্য</th><th>প্রকাশনা</th><th>কার্যক্রম</th></tr></thead><tbody>'+papers.map(p=>'<tr><td data-label="শিক্ষাবর্ষ">'+esc(p.exam_year)+'</td><td data-label="বোর্ড">'+esc(p.board_name||"বোর্ড উল্লেখ নেই")+'</td><td data-label="শ্রেণি">'+esc(p.class_name)+'</td><td data-label="বিষয়">'+esc(p.subject_name)+'</td><td data-label="মূল্য">৳'+esc(p.price)+'<small class="qss-table-note">'+(p.price>0?'ওয়াটারমার্ক নেই':'QSS ওয়াটারমার্ক')+'</small></td><td data-label="প্রকাশনা"><span class="qss-status-pill '+(p.is_published?"published":"unpublished")+'">'+(p.is_published?"প্রকাশিত":"অপ্রকাশিত")+'</span></td><td data-label="কার্যক্রম"><div class="qss-table-actions"><button class="btn btn-soft btn-small" data-past-preview="'+p.paper_id+'">👁️ প্রিভিউ</button><button class="btn btn-soft btn-small" data-past-publish="'+p.paper_id+'" data-state="'+(!p.is_published)+'">'+(p.is_published?'অপ্রকাশ করুন':'প্রকাশ করুন')+'</button><button class="btn btn-danger btn-small" data-past-delete="'+p.paper_id+'">মুছুন</button></div></td></tr>').join("")+'</tbody></table></div>':'<div class="empty">কোনো প্রশ্নপত্র আপলোড হয়নি।</div>';
 showLoadError("admin-past-purchase-list",errors[1],"প্রশ্নপত্র ক্রয় অনুরোধ");
 if(!errors[1])$("admin-past-purchase-list").innerHTML=purchases.length?'<div class="qss-admin-table-wrap"><table class="qss-admin-data-table qss-purchase-table"><thead><tr><th>প্রশ্নপত্র আইডি</th><th>সদস্য কোড</th><th>পরিমাণ</th><th>পেমেন্ট মাধ্যম</th><th>ট্রানজেকশন আইডি</th><th>অবস্থা</th><th>কার্যক্রম</th></tr></thead><tbody>'+purchases.map(p=>'<tr><td data-label="প্রশ্নপত্র আইডি">'+esc(p.paper_id)+'</td><td data-label="সদস্য কোড">'+esc(qssMemberCode(p.user_id))+'</td><td data-label="পরিমাণ">৳'+esc(p.amount)+'</td><td data-label="পেমেন্ট মাধ্যম">'+esc(p.payment_method)+'</td><td data-label="ট্রানজেকশন আইডি">'+esc(p.transaction_id)+'</td><td data-label="অবস্থা">'+esc(p.status)+'</td><td data-label="কার্যক্রম">'+(p.status==="pending"?'<div class="qss-table-actions"><button class="btn btn-primary btn-small" data-purchase-status="'+p.purchase_id+'" data-state="approved">অনুমোদন</button><button class="btn btn-danger btn-small" data-purchase-status="'+p.purchase_id+'" data-state="rejected">বাতিল</button></div>':'—')+'</td></tr>').join("")+'</tbody></table></div>':'<div class="empty">কোনো ক্রয় অনুরোধ নেই।</div>';
 const volumeById=new Map(volumes.map(v=>[String(v.volume_id),v]));
 const renderAdminVolumes=(type,id,label)=>{
  const el=$(id);if(!el)return;
  if(errors[2]){showLoadError(id,errors[2],label+" ভলিউম");return;}
  const rows=volumes.filter(v=>v.volume_type===type),requests=volumePurchases.filter(p=>volumeById.get(String(p.volume_id))?.volume_type===type);
  const requestStatus=errors[3]?'<div class="empty">ক্রয় অনুরোধ লোড হয়নি: '+esc(errors[3].message||String(errors[3]))+'</div>':(requests.length?requests.map(p=>'<article class="paper-order-admin"><p>সদস্য কোড: '+esc(qssMemberCode(p.user_id))+' • ভলিউম: '+esc(p.volume_id)+' • ৳'+esc(p.amount)+' • '+esc(p.payment_method)+' • '+esc(p.transaction_id)+' • '+esc(p.status)+'</p>'+(p.status==="pending"?'<button class="btn btn-primary btn-small" data-volume-purchase-status="'+p.purchase_id+'" data-state="approved">অনুমোদন</button> <button class="btn btn-danger btn-small" data-volume-purchase-status="'+p.purchase_id+'" data-state="rejected">বাতিল</button>':'')+'</article>').join(""):'<div class="empty">এই ধরনের কোনো ক্রয় অনুরোধ নেই।</div>');
  const option=(key,placeholder)=>'<option value="">'+placeholder+'</option>'+[...new Set(rows.map(v=>String(v[key]||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn",{numeric:true})).map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join("");
  const filterId="qss-admin-volume-filter-"+type;
  const renderRows=()=>{
   const year=el.querySelector('[data-filter-year]')?.value||"",board=el.querySelector('[data-filter-board]')?.value||"",klass=el.querySelector('[data-filter-class]')?.value||"";
   const filtered=rows.filter(v=>(!year||String(v.exam_year||"")===year)&&(!board||String(v.board_name||"")===board)&&(!klass||String(v.class_name||"")===klass));
   const cards=filtered.length?filtered.map(v=>'<article class="paper-order-admin qss-volume-card"><b>'+esc(v.title)+'</b><p>'+esc(v.exam_year)+' • '+esc(v.board_name||"পুরোনো ভলিউম")+' • '+esc(v.class_name)+' • '+(v.madrasa_gender==="male"?"ছাত্র":v.madrasa_gender==="female"?"ছাত্রী":"উভয়")+' • বর্তমান মূল্য: ৳'+esc(v.price)+'</p><p><span class="qss-status-pill '+(v.is_published?"published":"unpublished")+'">'+(v.is_published?"প্রকাশিত":"অপ্রকাশিত")+'</span> <span class="qss-status-pill neutral">'+(type==="question"?"প্রশ্নপত্র":"উত্তরপত্র")+'</span></p><input type="number" min="0" step="0.01" value="'+esc(v.price)+'" data-volume-price="'+v.volume_id+'"><button class="btn btn-soft btn-small" data-volume-save-price="'+v.volume_id+'">মূল্য সংরক্ষণ</button> <button class="btn btn-soft btn-small" data-volume-publish="'+v.volume_id+'" data-state="'+(!v.is_published)+'">'+(v.is_published?'অপ্রকাশ করুন':'প্রকাশ করুন')+'</button></article>').join(""):'<div class="empty">নির্বাচিত সন, বোর্ড ও শ্রেণিতে কোনো '+label+' ভলিউম পাওয়া যায়নি।</div>';
   const list=el.querySelector('[data-admin-volume-results]');if(list)list.innerHTML=cards;
  };
  el.innerHTML='<div class="qss-admin-volume-filters" id="'+filterId+'"><label>সন <select data-filter-year>'+option("exam_year","সকল সন")+'</select></label><label>বোর্ড <select data-filter-board>'+option("board_name","সকল বোর্ড")+'</select></label><label>শ্রেণি <select data-filter-class>'+option("class_name","সকল শ্রেণি")+'</select></label><button type="button" class="btn btn-soft btn-small" data-filter-reset>ফিল্টার মুছুন</button></div><div data-admin-volume-results></div><div class="divider"></div><h3>ক্রয় অনুরোধ যাচাই</h3>'+requestStatus;
  el.querySelectorAll("select[data-filter-year],select[data-filter-board],select[data-filter-class]").forEach(x=>x.addEventListener("change",renderRows));
  el.querySelector("[data-filter-reset]")?.addEventListener("click",()=>{el.querySelectorAll("select").forEach(x=>x.value="");renderRows();});
  renderRows();
 };
 renderAdminVolumes("question","admin-question-volume-list","প্রশ্নপত্র");renderAdminVolumes("answer","admin-answer-volume-list","উত্তরপত্র");
 const master=await Promise.allSettled([
  api("paper_boards","GET","select=board_name,is_active,sort_order&is_active=eq.true&order=sort_order.asc"),
  api("paper_classes","GET","select=board_name,madrasa_gender,class_name,is_active,sort_order&is_active=eq.true&order=sort_order.asc"),
  api("paper_subjects","GET","select=board,class_name,madrasa_gender,subject_name,is_active&is_active=eq.true")
 ]);
 let [boards,classes,subjects]=master.map((x,i)=>x.status==="fulfilled"?(x.value||[]):(i===0?cache.paper_boards||[]:i===1?cache.paper_classes||[]:cache.paper_subjects||[]));
 if(!boards.length&&Array.isArray(cache.paper_boards))boards=cache.paper_boards.filter(x=>x.is_active!==false).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0));
 if(!classes.length&&Array.isArray(cache.paper_classes))classes=cache.paper_classes.filter(x=>x.is_active!==false);
 if(!subjects.length&&Array.isArray(cache.paper_subjects))subjects=cache.paper_subjects.filter(x=>x.is_active!==false);
 qssPastUploadClasses=classes;qssPastUploadSubjects=subjects;populateAdminVolumeFormOptions();
}
document.addEventListener("change",e=>{const ids=["past-year","past-board","past-gender","past-class","past-subject"],i=ids.indexOf(e.target.id);if(i>=0){ids.slice(i+1).forEach(id=>{if($(id))$(id).value="";});renderPastPaperFilters();renderPastPaperList();}});
let qssPdfPreviewObjectUrl=null;
function openQssPdfPreview(url,title){
 const modal=$("qss-pdf-preview-modal"),frame=$("qss-pdf-preview-frame"),open=$("qss-pdf-preview-open");
 if(!modal||!frame)return;
 $("qss-pdf-preview-title").textContent=title||"PDF প্রিভিউ";
 frame.src=url;open.href=url;modal.style.display="flex";document.body.style.overflow="hidden";
}
function closeQssPdfPreview(){
 const modal=$("qss-pdf-preview-modal");if(!modal)return;
 modal.style.display="none";$("qss-pdf-preview-frame").src="about:blank";document.body.style.overflow="";
 if(qssPdfPreviewObjectUrl){URL.revokeObjectURL(qssPdfPreviewObjectUrl);qssPdfPreviewObjectUrl=null;}
}
$("past-admin-local-preview")?.addEventListener("click",()=>{
 const file=$("past-admin-file")?.files?.[0];if(!file){alert("আগে একটি PDF ফাইল নির্বাচন করুন।");return;}
 if(file.type!=="application/pdf"){alert("শুধু PDF ফাইল প্রিভিউ করা যাবে।");return;}
 if(qssPdfPreviewObjectUrl)URL.revokeObjectURL(qssPdfPreviewObjectUrl);
 qssPdfPreviewObjectUrl=URL.createObjectURL(file);openQssPdfPreview(qssPdfPreviewObjectUrl,file.name);
});
$("qss-pdf-preview-close")?.addEventListener("click",closeQssPdfPreview);
$("qss-pdf-preview-modal")?.addEventListener("click",e=>{if(e.target.id==="qss-pdf-preview-modal")closeQssPdfPreview()});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeQssPdfPreview()});
document.addEventListener("click",async e=>{
 const preview=e.target.closest("[data-past-preview]");if(preview){try{const r=await qssPastPaperAction({action:"admin-preview-url",paper_id:preview.dataset.pastPreview});openQssPdfPreview(r.url,"প্রশ্নপত্র PDF প্রিভিউ");}catch(err){alert("প্রিভিউ খোলা যায়নি: "+err.message)}}
 const open=e.target.closest("[data-past-open]");if(open){try{const r=await qssPastPaperAction({action:"signed-url",paper_id:open.dataset.pastOpen});window.open(r.url,"_blank","noopener")}catch(err){alert(err.message)}}
 const volumePaper=e.target.closest("[data-volume-paper-open]");if(volumePaper){const btn=volumePaper;btn.disabled=true;try{const r=await qssPastPaperAction({action:"volume-files",volume_id:btn.dataset.volumePaperOpen});const wanted=btn.dataset.paperTitle;const file=(r.files||[]).find(x=>x.title===wanted)||(r.files||[]).find(x=>String(x.title||"").includes(wanted)||wanted.includes(String(x.title||"")))||((r.files||[]).length===1?r.files[0]:null);if(!file?.url)throw Error("এই কিতাবের PDF পাওয়া যায়নি অথবা দেখার অনুমতি নেই।");openQssPdfPreview(file.url,wanted+" — PDF");}catch(err){alert(err.message)}finally{btn.disabled=false}}
 const buy=e.target.closest("[data-past-buy]");if(buy){const id=buy.dataset.pastBuy,method=document.querySelector('[data-pay-method="'+id+'"]')?.value,trx=document.querySelector('[data-pay-trx="'+id+'"]')?.value;if(!method||!trx){alert("পেমেন্ট মাধ্যম ও ট্রানজেকশন আইডি দিন");return}try{await qssPastPaperAction({action:"purchase-request",paper_id:id,payment_method:method,transaction_id:trx});alert("ক্রয় অনুরোধ জমা হয়েছে। অনুমোদনের পর PDF পাওয়া যাবে।")}catch(err){alert(err.message)}}
 const pub=e.target.closest("[data-past-publish]");if(pub){await api("qss_past_papers","PATCH","paper_id=eq."+pub.dataset.pastPublish,{is_published:pub.dataset.state==="true"});await loadAdminPastPapers()}
 const del=e.target.closest("[data-past-delete]");if(del&&confirm("প্রশ্নপত্রটি মুছে ফেলবেন?")){await api("qss_past_papers","DELETE","paper_id=eq."+del.dataset.pastDelete);await loadAdminPastPapers()}
 const ps=e.target.closest("[data-purchase-status]");if(ps){await api("qss_paper_purchases","PATCH","purchase_id=eq."+ps.dataset.purchaseStatus,{status:ps.dataset.state});await loadAdminPastPapers()}
 const vs=e.target.closest("[data-volume-save-price]");if(vs){const price=document.querySelector('[data-volume-price="'+vs.dataset.volumeSavePrice+'"]')?.value;await api("qss_paper_volumes","PATCH","volume_id=eq."+vs.dataset.volumeSavePrice,{price:Number(price||0)});await loadAdminPastPapers()}
 const vp=e.target.closest("[data-volume-publish]");if(vp){await api("qss_paper_volumes","PATCH","volume_id=eq."+vp.dataset.volumePublish,{is_published:vp.dataset.state==="true"});await loadAdminPastPapers();await loadPastPapers()}
 const vo=e.target.closest("[data-volume-open]");if(vo){try{const r=await qssPastPaperAction({action:"volume-files",volume_id:vo.dataset.volumeOpen});const host=vo.closest("article");let box=host.querySelector(".volume-files");if(!box){box=document.createElement("div");box.className="volume-files";host.appendChild(box)}box.innerHTML=r.files.length?r.files.map(x=>x.type==="typed"?'<article class="answer"><b>'+esc(x.title)+' • '+esc(x.exam_year||"")+'</b>'+(x.answers||[]).map(a=>'<p><b>প্রশ্ন '+esc(a.question_number)+' • জুজ '+esc(a.question_juz)+'</b><br>'+esc(a.answer)+'<br>রেফারেন্স: '+esc(a.reference_page||"—")+'</p>').join("")+'</article>':'<p><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+' — PDF খুলুন</a></p>').join(""):'<p class="sub">অনুমোদিত কোনো উত্তরপত্র পাওয়া যায়নি।</p>'}catch(err){alert(err.message)}}
 const vb=e.target.closest("[data-volume-buy]");if(vb){const id=vb.dataset.volumeBuy,method=document.querySelector('[data-vol-method="'+id+'"]')?.value,trx=document.querySelector('[data-vol-trx="'+id+'"]')?.value;if(!method||!trx){alert("পেমেন্ট মাধ্যম ও ট্রানজেকশন আইডি দিন");return}try{await qssPastPaperAction({action:"volume-purchase-request",volume_id:id,payment_method:method,transaction_id:trx});alert("ভলিউম ক্রয় অনুরোধ জমা হয়েছে। অনুমোদনের পর সদস্য অ্যাকাউন্টে যুক্ত হবে।")}catch(err){alert(err.message)}}
 const vps=e.target.closest("[data-volume-purchase-status]");if(vps){await api("qss_volume_purchases","PATCH","purchase_id=eq."+vps.dataset.volumePurchaseStatus,{status:vps.dataset.state});await loadAdminPastPapers()}
});
function updateQssVolumeClassOptions(form){
 const board=form?.elements?.board_name,gender=form?.elements?.madrasa_gender,cls=form?.elements?.class_name,subject=form?.elements?.subject_name;if(!board||!cls)return;
 const oldClass=cls.value,classSource=qssPastUploadClasses.length?qssPastUploadClasses:(cache.paper_classes||[]),rows=classSource.filter(x=>x.board_name===board.value&&x.is_active!==false&&(!gender?.value||gender.value==="both"||x.madrasa_gender===gender.value)).sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)),names=[...new Set(rows.map(x=>x.class_name))];
 cls.innerHTML='<option value="">'+(names.length?"জামাত নির্বাচন করুন":"এই বোর্ডে জামাত পাওয়া যায়নি")+'</option>'+names.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");cls.disabled=!board.value||!names.length;if(names.includes(oldClass))cls.value=oldClass;
 if(subject){const oldSubject=subject.value,subjectSource=qssPastUploadSubjects.length?qssPastUploadSubjects:(cache.paper_subjects||[]),subjects=[...new Set(subjectSource.filter(x=>x.is_active!==false&&x.board===board.value&&x.class_name===cls.value&&(!gender?.value||gender.value==="both"||x.madrasa_gender===gender.value)).map(x=>x.subject_name).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"bn"));subject.innerHTML='<option value="">'+(subjects.length?"বিষয় নির্বাচন করুন":"এই শ্রেণীতে বিষয় পাওয়া যায়নি")+'</option>'+subjects.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");subject.disabled=!cls.value||!subjects.length;if(subjects.includes(oldSubject))subject.value=oldSubject;}
}
document.querySelectorAll("[data-volume-create]").forEach(form=>{form.elements.board_name?.addEventListener("change",()=>updateQssVolumeClassOptions(form));form.elements.madrasa_gender?.addEventListener("change",()=>updateQssVolumeClassOptions(form));form.elements.class_name?.addEventListener("change",()=>updateQssVolumeClassOptions(form));});
async function ensureQssVolumeForRecord(type,record){
 const board=record.board_name||null,gender=record.madrasa_gender||null,subject=type==="answer"?(record.subject_name||null):null;if(!record.exam_year||!record.class_name||!board)return null;
 const subjectScoped=type==="answer"&&!!subject;
 const base="volume_type=eq."+type+"&exam_year=eq."+encodeURIComponent(record.exam_year)+"&class_name=eq."+encodeURIComponent(record.class_name)+"&board_name=eq."+encodeURIComponent(board)+(subjectScoped?"&subject_name=eq."+encodeURIComponent(subject)+"&"+(gender?"madrasa_gender=eq."+encodeURIComponent(gender):"madrasa_gender=is.null"):"&"+(gender?"madrasa_gender=eq."+encodeURIComponent(gender):"madrasa_gender=is.null"));
 let found=await api("qss_paper_volumes","GET","select=volume_id&"+base+"&limit=1");
 let volume=found?.[0];
 if(!volume){const volumeGender=gender,title=record.exam_year+" • "+board+" • "+record.class_name+(subject?" • "+subject:"")+" "+(type==="question"?"প্রশ্নপত্র":"উত্তরপত্র")+" ভলিউম";try{await api("qss_paper_volumes","POST","",{volume_type:type,exam_year:record.exam_year,class_name:record.class_name,board_name:board,subject_name:subject,madrasa_gender:volumeGender,title,price:0,is_published:false});}catch(err){if(!String(err.message).includes("duplicate")&&!String(err.message).includes("409"))throw err;}found=await api("qss_paper_volumes","GET","select=volume_id&"+base+"&limit=1");volume=found?.[0];}
 if(!volume)return null;
 const table=type==="question"?"qss_paper_volume_items":"qss_answer_volume_items",key=type==="question"?"paper_id":"submission_id",id=type==="question"?record.paper_id:record.submission_id;
 if(!id)return volume.volume_id;
 const existing=await api(table,"GET","select="+key+"&volume_id=eq."+volume.volume_id+"&"+key+"=eq."+id+"&limit=1");
 if(!existing.length){try{await api(table,"POST","",{volume_id:volume.volume_id,[key]:id});}catch(err){if(!String(err.message).includes("duplicate")&&!String(err.message).includes("409"))throw err;}}
 return volume.volume_id;
}
function renderQssApprovedAnswerPicker(form){
 if(form?.dataset.volumeCreate!=="answer")return;
 const host=form.querySelector("[data-approved-answer-picker]");if(!host)return;
 const year=form.elements.exam_year.value.trim(),board=form.elements.board_name.value,gender=form.elements.madrasa_gender.value,klass=form.elements.class_name.value,subject=form.elements.subject_name.value;
 if(!year||!board||!klass||!subject){host.innerHTML='<div class="empty">প্রথমে শিক্ষাবর্ষ, বোর্ড, মাদরাসার ধরন, জামাত ও বিষয় নির্বাচন করুন।</div>';return;}
 const rows=(cache.answer_submissions||[]).filter(x=>x.status==="approved"&&x.submission_mode==="files"&&x.pdf_path&&x.exam_year===year&&x.board_name===board&&x.class_name===klass&&x.subject_name===subject&&(gender==="both"||!gender||x.madrasa_gender===gender));
 if(!rows.length){host.innerHTML='<div class="empty">এই নির্বাচনের জন্য আগে থেকে অনুমোদিত PDF পাওয়া যায়নি। চাইলে নিচে নতুন PDF আপলোড করুন।</div>';return;}
 host.innerHTML=rows.map(x=>'<label class="qss-approved-answer-option"><input type="radio" name="approved_submission_id" value="'+esc(x.submission_id)+'"><span><b>'+esc(x.answer_code||x.subject_name||"অনুমোদিত উত্তরপত্র")+'</b><small>'+esc(x.exam_year)+' • '+esc(x.class_name)+' • '+esc(x.subject_name)+' • '+(x.madrasa_gender==="male"?"ছাত্র":x.madrasa_gender==="female"?"ছাত্রী":"উভয়")+'</small></span></label>').join("");
}
document.querySelectorAll('[data-volume-create="answer"]').forEach(form=>{
 ["exam_year","board_name","madrasa_gender","class_name","subject_name"].forEach(name=>form.elements[name]?.addEventListener("change",()=>renderQssApprovedAnswerPicker(form)));
 form.elements.exam_year?.addEventListener("input",()=>renderQssApprovedAnswerPicker(form));
});
document.querySelectorAll("[data-volume-create]").forEach(form=>form.addEventListener("submit",async e=>{
 e.preventDefault();const btn=e.submitter,type=form.dataset.volumeCreate,year=form.elements.exam_year.value.trim(),board=form.elements.board_name.value,genderChoice=form.elements.madrasa_gender?.value||"",gender=genderChoice==="both"?null:genderChoice||null,klass=form.elements.class_name.value,subject=type==="answer"?(form.elements.subject_name?.value||""):null,price=Number(form.elements.price.value||0);
 if(!year||!board||!klass||!Number.isFinite(price)||price<0||(type==="answer"&&(!subject||!genderChoice))){alert("শিক্ষাবর্ষ, বোর্ড, মাদরাসার ধরন, জামাত, বিষয় ও সঠিক মূল্য দিন।");return;}
 const newFiles=type==="answer"?Array.from(form.elements.answer_pdfs?.files||[]):[];
  if(type==="answer"&&newFiles.length>1){alert("একটি ভলিউমের জন্য একটি PDF-ই আপলোড করা যাবে।");return;}
 const selectedAnswer=form.querySelector('[name="approved_submission_id"]:checked');const selectedIds=type==="answer"?(selectedAnswer?[selectedAnswer.value]:[]):[];
 if(type==="answer"&&!newFiles.length&&!selectedIds.length){alert("অন্তত একটি নতুন PDF আপলোড করুন অথবা অনুমোদিত PDF তালিকা থেকে নির্বাচন করুন।");return;}
 for(const file of newFiles){if(!file.name.toLowerCase().endsWith(".pdf")||(file.type&&file.type!=="application/pdf")){alert("শুধু PDF ফাইল আপলোড করা যাবে: "+file.name);return;}if(file.size>50*1024*1024){alert("প্রতি PDF সর্বোচ্চ ৫০ MB হতে পারবে: "+file.name);return;}}
 if(type==="answer"&&(!adminSession?.user?.id||!hasAdminPermission("past_papers"))){alert("এই ফিচার ব্যবহারের অনুমতি নেই।");return;}btn.disabled=true;const uploadedPaths=[],createdSubmissionIds=[];let createdVolumeId=null;
 try{
  let records=[];
  if(type==="question"){records=await api("qss_past_papers","GET","select=paper_id,exam_year,class_name,board_name,madrasa_gender,is_published&exam_year=eq."+encodeURIComponent(year)+"&class_name=eq."+encodeURIComponent(klass)+"&board_name=eq."+encodeURIComponent(board)+"&order=subject_name.asc");records=records.filter(x=>!gender||x.madrasa_gender===gender);}
  else{
   records=(cache.answer_submissions||[]).filter(x=>selectedIds.includes(x.submission_id)&&x.status==="approved"&&x.submission_mode==="files"&&x.pdf_path&&x.exam_year===year&&x.class_name===klass&&x.board_name===board&&x.subject_name===subject&&(!gender||x.madrasa_gender===gender));
   if(records.length!==selectedIds.length)throw Error("নির্বাচিত অনুমোদিত PDF-গুলোর কিছু তথ্য আর নির্বাচনের সঙ্গে মিলছে না। আবার নির্বাচন করুন।");
   if(!records.length&&!newFiles.length)throw Error("নির্বাচিত কোনো অনুমোদিত PDF পাওয়া যায়নি।");
  }
  if(type==="question"&&!records.length)throw Error("এই সন ও জামাতের কোনো প্রশ্নপত্র পাওয়া যায়নি।");
  const lookup="volume_type=eq."+type+"&exam_year=eq."+encodeURIComponent(year)+"&class_name=eq."+encodeURIComponent(klass)+"&board_name=eq."+encodeURIComponent(board)+(type==="answer"?"&subject_name=eq."+encodeURIComponent(subject)+"&"+(gender?"madrasa_gender=eq."+encodeURIComponent(gender):"madrasa_gender=is.null"):"&"+(gender?"madrasa_gender=eq."+encodeURIComponent(gender):"madrasa_gender=is.null"));
  const existingVolume=(await api("qss_paper_volumes","GET","select=volume_id,title&"+lookup+"&limit=1"))[0];
  if(existingVolume)throw Error("এই শিক্ষাবর্ষ, বোর্ড, মাদরাসার ধরন, শ্রেণি ও বিষয়ের ভলিউম আগে থেকেই তৈরি আছে। একই তথ্য দিয়ে দ্বিতীয় ভলিউম বা নতুন PDF যোগ করা যাবে না। বিদ্যমান ভলিউমটি তালিকা থেকে দেখুন।");
  await api("qss_paper_volumes","POST","",{volume_type:type,exam_year:year,class_name:klass,board_name:board,subject_name:subject,madrasa_gender:gender,title:year+" • "+board+" • "+klass+(subject?" • "+subject:"")+" "+(type==="question"?"প্রশ্নপত্র":"উত্তরপত্র")+" ভলিউম",price,is_published:false});
  const created=(await api("qss_paper_volumes","GET","select=volume_id&"+lookup+"&limit=1"))[0];
  if(!created)throw Error("ভলিউম তৈরি হয়েছে, কিন্তু শনাক্ত করা যায়নি।");createdVolumeId=created.volume_id;
  await api("qss_paper_volumes","PATCH","volume_id=eq."+createdVolumeId,{price,is_published:false});
  const table=type==="question"?"qss_paper_volume_items":"qss_answer_volume_items",key=type==="question"?"paper_id":"submission_id";
  for(const r of records){try{await api(table,"POST","",{volume_id:createdVolumeId,[key]:type==="question"?r.paper_id:r.submission_id});}catch(err){if(!String(err.message).includes("duplicate")&&!String(err.message).includes("409"))throw err;}}
  if(type==="answer"){
   for(const file of newFiles){
    const submissionId=crypto.randomUUID(),safeName=file.name.normalize("NFKD").replace(/[^\w.-]+/g,"_").slice(-100)||"answer.pdf",path=adminSession.user.id+"/"+submissionId+"/"+crypto.randomUUID()+"-"+safeName;
    const up=await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+path,{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/pdf","x-upsert":"false"},body:file});
    if(!up.ok)throw Error("PDF আপলোড হয়নি ("+file.name+"): "+(await up.text()).slice(0,180));
    uploadedPaths.push(path);
    await api("answer_submissions","POST","",{submission_id:submissionId,user_id:adminSession.user.id,exam_year:year,class_name:klass,subject_name:subject,answer_type:"both",submission_mode:"files",pdf_path:path,source_path:path,status:"approved",board_name:board,madrasa_gender:gender,reviewed_at:new Date().toISOString()});
    createdSubmissionIds.push(submissionId);
    try{await api("qss_answer_volume_items","POST","",{volume_id:createdVolumeId,submission_id:submissionId});}catch(err){if(!String(err.message).includes("duplicate")&&!String(err.message).includes("409"))throw err;}
   }
  }
  const total=records.length+createdSubmissionIds.length;
  alert((type==="question"?"প্রশ্নপত্র":"উত্তরপত্র")+" ভলিউম তৈরি/হালনাগাদ হয়েছে। "+total+"টি PDF/কিতাব যুক্ত হয়েছে। ভলিউমটি অপ্রকাশিত রাখা হয়েছে; যাচাই শেষে তালিকা থেকে প্রকাশ করুন।");
  form.reset();form.elements.price.value="0";updateQssVolumeClassOptions(form);renderQssApprovedAnswerPicker(form);await loadAdmin();
 }catch(err){
  for(const id of createdSubmissionIds){try{await api("qss_answer_volume_items","DELETE","volume_id=eq."+createdVolumeId+"&submission_id=eq."+id)}catch(_){}try{await api("answer_submissions","DELETE","submission_id=eq."+id)}catch(_){}}
  for(const path of uploadedPaths){try{await fetch(SUPABASE_URL+"/storage/v1/object/answer-submissions/"+path.split("/").map(encodeURIComponent).join("/"),{method:"DELETE",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token()}})}catch(_){}}
  alert("ভলিউম তৈরি হয়নি: "+err.message);
 }finally{btn.disabled=false;}
}));

$("past-paper-upload-form")?.addEventListener("submit",async e=>{
 e.preventDefault();const status=$("past-admin-upload-status"),file=$("past-admin-file").files[0];if(!file)return;
 status.textContent="PDF আপলোড ও ওয়াটারমার্ক তৈরি হচ্ছে...";
 try{const metadata={exam_year:$("past-admin-year").value.trim(),class_name:$("past-admin-class").value,subject_name:$("past-admin-subject").value,board_name:$("past-admin-board").value,madrasa_gender:$("past-admin-gender").value,price:$("past-admin-price").value,is_published:$("past-admin-publish").checked};const sameYear=await api("qss_past_papers","GET","select=paper_id,exam_year,class_name,subject_name,board_name,madrasa_gender&exam_year=eq."+encodeURIComponent(metadata.exam_year));const norm=v=>String(v??"").trim().toLocaleLowerCase();const duplicate=sameYear.find(p=>norm(p.class_name)===norm(metadata.class_name)&&norm(p.subject_name)===norm(metadata.subject_name)&&norm(p.board_name)===norm(metadata.board_name)&&norm(p.madrasa_gender)===norm(metadata.madrasa_gender));if(duplicate)throw Error("এই শিক্ষাবর্ষ, বোর্ড, মাদরাসার ধরন, শ্রেণি ও বিষয়ের প্রশ্নপত্র আগে থেকেই আপলোড করা আছে। একই তথ্য দিয়ে দ্বিতীয়বার আপলোড করা যাবে না।");const result=await qssPastPaperAction({action:"upload",metadata:JSON.stringify(metadata),file});if(result?.paper)await ensureQssVolumeForRecord("question",result.paper);e.target.reset();$("past-admin-price").value="0";status.textContent="প্রশ্নপত্র সংরক্ষিত এবং সংশ্লিষ্ট সন-জামাতের ভলিউমে যুক্ত হয়েছে।";await loadAdminPastPapers();}catch(err){status.textContent="ব্যর্থ: "+err.message}
});
window.addEventListener("hashchange",()=>{if(["#manage-past-papers","#manage-question-volumes","#manage-answer-volumes"].includes(location.hash))loadAdminPastPapers()});



/* QSS Smart Search — phase 1 */
function qssSmartNormalize(value){
 return String(value||"").toLowerCase().replace(/[০-৯]/g,d=>"০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[অ-হড়ঢ়য়ৎংঃঁািীুূৃেৈোৌ্]/g,"$&").replace(/[.,!?;:()[\]{}"'“”‘’]/g," ").replace(/\\s+/g," ").trim();
}
function qssSmartSearch(){
 const input=$("qss-smart-query"),out=$("qss-smart-results");if(!input||!out)return;
 const raw=input.value.trim();if(!raw){out.innerHTML='<p class="sub">অনুসন্ধানের জন্য একটি শব্দ বা বাক্য লিখুন।</p>';return}
 const normalized=qssSmartNormalize(raw);
 const stop=new Set(["চাই","দরকার","দেখাও","দেখতে","খুঁজে","খুঁজুন","প্লিজ","আমাকে","এর","একটি","কোন","কোনো","এবং","সকল","সব","প্রশ্নপত্র","প্রশ্ন","কিতাব","বই","উত্তর","উত্তরপত্র"]);
 const tokens=normalized.split(/\\s+/).filter(x=>x.length>1&&!stop.has(x));
 const items=[];
 const add=(type,title,detail,haystack,href,rank=0)=>{
  const text=qssSmartNormalize(haystack);let score=rank;
  for(const token of tokens)if(text.includes(token))score+=token.length>3?3:2;
  if(score>0)items.push({type,title,detail,href,score});
 };
 (cache.books||[]).filter(x=>x.is_active).forEach(x=>add("বই ও শিক্ষাসামগ্রী",x.book_name,(x.category||"")+" • "+(x.marhala_id||""),[x.book_name,x.category,x.marhala_id].join(" "),"#resources"));
 (cache.questions||[]).filter(x=>x.status==="answered"&&x.answer).forEach(x=>add("প্রকাশিত প্রশ্নোত্তর",x.question,(x.marhala||"")+" • যাচাইকৃত প্রকাশিত উত্তর",[x.question,x.answer,x.marhala].join(" "),"#public-answers"));
 (cache.qss_library_resources||[]).forEach(x=>add("ডিজিটাল লাইব্রেরি",x.title,(x.author||"")+" • "+(x.category||""),[x.title,x.author,x.category,x.description].join(" "),"#digital-library"));
 (qssPastPapers||[]).forEach(x=>add("বিগত বছরের প্রশ্ন",x.subject_name||x.title,[x.exam_year,x.board_name,x.class_name].filter(Boolean).join(" • "),[x.subject_name,x.title,x.exam_year,x.board_name,x.class_name,x.paper_type].join(" "),"#member-past-papers"));
 (qssPastVolumes||[]).forEach(x=>add(x.volume_type==="answer"?"উত্তরপত্র ভলিউম":"প্রশ্নপত্র ভলিউম",x.title||x.volume_name||x.subject_name||"প্রকাশিত ভলিউম",[x.exam_year,x.board_name,x.class_name].filter(Boolean).join(" • "),[x.title,x.volume_name,x.subject_name,x.exam_year,x.board_name,x.class_name,x.volume_type].join(" "),x.volume_type==="answer"?"#member-answer-volumes":"#member-question-volumes"));
 const unique=[...new Map(items.sort((a,b)=>b.score-a.score).map(x=>[x.type+"|"+x.title+"|"+x.detail,x])).values()].slice(0,30);
 out.innerHTML=unique.length?'<div class="qss-smart-result-count">'+unique.length+'টি প্রাসঙ্গিক ফলাফল</div>'+unique.map(x=>'<a class="qss-smart-result" href="'+x.href+'"><span class="qss-smart-result-type">'+esc(x.type)+'</span><b>'+esc(x.title||"শিরোনাম নেই")+'</b><small>'+esc(x.detail||"")+'</small><span class="qss-smart-result-arrow">দেখুন →</span></a>').join(""):'<div class="empty">কোনো মিল পাওয়া যায়নি। বানান বা অনুসন্ধানের শব্দ পরিবর্তন করে আবার চেষ্টা করুন।</div>';
}
$("qss-smart-submit")?.addEventListener("click",qssSmartSearch);
$("qss-smart-query")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();qssSmartSearch()}});
$("qss-smart-query")?.addEventListener("input",e=>{if(!e.target.value.trim())$("qss-smart-results").innerHTML='<p class="sub">আপনার প্রয়োজনীয় বিষয় লিখে অনুসন্ধান করুন।</p>'});
document.addEventListener("click",e=>{const b=e.target.closest("[data-smart-example]");if(!b)return;const input=$("qss-smart-query");if(input){input.value=b.dataset.smartExample;qssSmartSearch();input.focus()}});


async function qssSearchApprovedAnswerQuestions(){
 const input=$("qss-answer-search-input"),out=$("qss-answer-search-results"),btn=$("qss-answer-search-btn");
 if(!input||!out)return;
 const query=input.value.trim();if(!query){out.innerHTML='<p class="sub">প্রথমে প্রশ্নের কিছু অংশ লিখুন।</p>';return}
 if(btn)btn.disabled=true;out.innerHTML='<p class="sub">প্রশ্ন ও উত্তর খোঁজা হচ্ছে...</p>';
 try{
  const response=await fetch(SUPABASE_URL+"/rest/v1/rpc/qss_search_published_answer_questions",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+token(),"Content-Type":"application/json"},body:JSON.stringify({p_query:query,p_limit:30})});
  const data=await response.json();if(!response.ok)throw Error(data.message||data.details||"অনুসন্ধান সম্পন্ন হয়নি");
  out.innerHTML=data.length?data.map(x=>'<article class="qss-public-answer-result"><div class="qss-public-answer-meta">'+esc(x.exam_year||"")+' • '+esc(x.board_name||"")+' • '+esc(x.class_name||"")+' • '+esc(x.subject_name||"")+'</div><h3>প্রশ্ন '+esc(x.question_number||"—")+' • ('+esc(x.question_juz||"—")+')</h3><div class="qss-public-question-text">'+esc(x.question||"")+'</div><h4>উত্তর</h4><div class="qss-public-answer-text">'+qssCleanAnswerHtml(x.answer||"")+'</div>'+(x.reference_page?'<small class="sub">রেফারেন্স পৃষ্ঠা: '+esc(x.reference_page)+'</small>':'')+'</article>').join(""):'<div class="empty">এই লেখার সঙ্গে মিলে কোনো অনুমোদিত প্রশ্ন-উত্তর পাওয়া যায়নি। অন্য শব্দ দিয়ে চেষ্টা করুন।</div>';
 }catch(err){out.innerHTML='<p class="status">অনুসন্ধান করা যায়নি: '+esc(err.message)+'</p>'}
 finally{if(btn)btn.disabled=false}
}
$("qss-answer-search-btn")?.addEventListener("click",qssSearchApprovedAnswerQuestions);
$("qss-answer-search-input")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();qssSearchApprovedAnswerQuestions()}});
