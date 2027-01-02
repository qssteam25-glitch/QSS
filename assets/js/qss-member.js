/* QSS member dashboard feature controller
 * Uses the existing Supabase session, REST API, RLS policies and QSS edge function.
 */
(() => {
  "use strict";
  if (document.body.dataset.qssPage !== "user-dashboard") return;
  if (window.__qssMemberFeaturesReady) return;
  window.__qssMemberFeaturesReady = true;

  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money = v => "৳" + Number(v || 0).toLocaleString("bn-BD");
  const date = v => v ? new Date(v).toLocaleString("bn-BD",{dateStyle:"medium",timeStyle:"short"}) : "—";
  const qs = o => Object.entries(o).filter(([,v])=>v!==undefined&&v!==null&&v!=="").map(([k,v])=>k+"="+encodeURIComponent(v)).join("&");
  const api = (...args) => window.api(...args);
  const cache = {
    profile:null, boards:[], classes:[], subjects:[], settings:{}, submissions:[], demands:[],
    orders:[], paperPurchases:[], volumePurchases:[], listings:[], answerRequests:[], purchasesAccess:[], listingAnswers:[], sellerEarnings:[],
    pastPapers:[], volumes:[], volumeItems:[], notifications:[], tickets:[], favorites:[], downloads:[],
    invoices:[], questions:[], practiceHistory:[], library:[], books:[], publishedQuestions:[], notices:[], earningNotes:[]
  };
  let userId = "";
  let currentDraft = null;
  let practiceQuestions = [];
  let practiceResult = null;
  let selectedListing = null;
  let knownNotificationIds = null;
  let notificationSoundEnabled = localStorage.getItem("qss_member_notification_sound") !== "false";

  function status(id, message, error=false) {
    const el=$(id); if(!el)return;
    el.textContent=message;
    el.style.color=error?"#b42318":"";
  }
  function empty(host,message){ if(host)host.innerHTML='<div class="empty">'+esc(message)+'</div>'; }
  function opts(el, rows, value, label, first="নির্বাচন করুন") {
    if(!el)return;
    const old=el.value;
    el.innerHTML='<option value="">'+esc(first)+'</option>'+rows.map(r=>'<option value="'+esc(r[value])+'">'+esc(r[label])+'</option>').join("");
    if(rows.some(r=>String(r[value])===old))el.value=old;
  }
  function profileApproved() {
    return !!cache.profile && cache.profile.is_active===true && String(cache.profile.status||"").toLowerCase()==="approved";
  }
  function requireApproved() {
    if(profileApproved())return true;
    alert("আপনার সদস্যপদ এখনো অনুমোদিত/সক্রিয় নয়। অনুমোদনের পর এই সুবিধা ব্যবহার করতে পারবেন।");
    return false;
  }
  async function loadRows(table, query) {
    try { const r=await api(table,"GET",query,null,false); return Array.isArray(r)?r:[]; }
    catch(e){ console.warn("QSS member load",table,e); return []; }
  }
  async function loadSettings() {
    try { const result=await edgePast("payment-info"); cache.settings=result.payments||{}; }
    catch(e){ console.warn("QSS payment instructions unavailable",e); cache.settings={}; }
  }
  async function validateMemberSession(){
    let session=window.getMemberSession?.();
    if(!session?.access_token||!session?.user?.id)throw new Error("সদস্য সেশন পাওয়া যায়নি। আবার লগইন করুন।");
    let response=await fetch(window.SUPABASE_URL+"/auth/v1/user",{headers:{apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token}});
    if(response.status===401&&await window.refreshMemberSession?.()){
      session=window.getMemberSession?.();
      response=await fetch(window.SUPABASE_URL+"/auth/v1/user",{headers:{apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token}});
    }
    if(!response.ok){localStorage.removeItem("qss_member_session");window.location.replace("/user.html#member-login");throw new Error("সেশন মেয়াদ শেষ হয়েছে। আবার লগইন করুন।");}
    const authUser=await response.json();
    if(authUser.id!==session.user.id)throw new Error("সদস্য সেশন যাচাই করা যায়নি।");
    return session;
  }
  async function loadMemberData() {
    const s=await validateMemberSession();
    userId=s.user.id;
    const [profile,boards,classes,subjects,submissions,demands,orders,papers,volPurchases,
      listings,answerRequests,purchasesAccess,sellerEarnings,past,volumes,volumeItems,notifications,tickets,favorites,downloads,invoices,questions,
      practiceHistory,library,books,publishedQuestions,notices,earningNotes]=await Promise.all([
      loadRows("users",qs({select:"*",user_id:"eq."+userId})),
      loadRows("paper_boards","select=*&is_active=eq.true&order=sort_order.asc,board_name.asc"),
      loadRows("paper_classes","select=*&is_active=eq.true&order=sort_order.asc,class_name.asc"),
      loadRows("paper_subjects","select=*&is_active=eq.true&order=subject_name.asc"),
      loadRows("answer_submissions",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_member_demands",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("question_paper_orders",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_paper_purchases",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_volume_purchases",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("answer_marketplace_listings","select=*&order=created_at.desc"),
      loadRows("answer_purchase_requests",qs({select:"*",buyer_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("answer_purchase_access",qs({select:"*",buyer_id:"eq."+userId,order:"granted_at.desc"})),
      loadRows("answer_seller_earnings",qs({select:"*",seller_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_past_papers","select=*&is_published=eq.true&order=created_at.desc"),
      loadRows("qss_paper_volumes","select=*&is_published=eq.true&order=created_at.desc"),
      loadRows("qss_paper_volume_items","select=volume_id,paper_id"),
      loadRows("qss_notifications",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_support_tickets",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_favorites",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_download_logs",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_invoices",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("questions",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_practice_attempts",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_library_resources","select=*&is_active=eq.true&order=sort_order.asc,created_at.desc"),
      loadRows("books","select=*&is_active=eq.true&order=book_name.asc"),
      loadRows("questions","select=*&status=eq.answered&answer=not.is.null&order=created_at.desc"),
      loadRows("qss_homepage_content","select=*&content_type=eq.notice&is_active=eq.true&order=sort_order.asc,created_at.desc"),
      loadRows("qss_member_earning_notes",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"}))
    ]);
    cache.profile=profile[0]||null; cache.boards=boards; cache.classes=classes; cache.subjects=subjects;
    cache.submissions=submissions; cache.demands=demands; cache.orders=orders; cache.paperPurchases=papers;
    cache.volumePurchases=volPurchases; cache.listings=listings; cache.answerRequests=answerRequests; cache.purchasesAccess=purchasesAccess; cache.sellerEarnings=sellerEarnings; cache.pastPapers=past; cache.volumes=volumes; cache.volumeItems=volumeItems;
    cache.notifications=notifications; cache.tickets=tickets; cache.favorites=favorites; cache.downloads=downloads;
    cache.invoices=invoices; cache.questions=questions; cache.practiceHistory=practiceHistory; cache.library=library; cache.books=books; cache.publishedQuestions=publishedQuestions; cache.notices=notices; cache.earningNotes=earningNotes;
    const [earnings,withdrawals]=await Promise.all([
      loadRows("qss_member_earnings",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
      loadRows("qss_withdrawal_requests",qs({select:"*",user_id:"eq."+userId,order:"requested_at.desc"}))
    ]);
    cache.earnings=earnings;cache.withdrawals=withdrawals;
    await loadSettings();
    const listingIds=listings.map(x=>x.submission_id).filter(Boolean);
    if(listingIds.length){
      const ids="("+listingIds.join(",")+")";
      cache.listingAnswers=await loadRows("answer_submissions","select=submission_id,exam_year,class_name,subject_name,answer_type,coverage_type,answer_code,created_at,submission_mode&submission_id=in."+encodeURIComponent(ids));
    }
    renderAll();
    if (typeof window.qssRefreshWriterCenter === "function") window.qssRefreshWriterCenter().catch(err => console.warn("Writer center refresh", err));
  }

  async function uploadMemberAvatar(file){
    const session=window.getMemberSession?.();
    if(!session?.access_token||!userId)throw new Error("আবার লগইন করুন।");
    const allowed={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
    if(!file||!allowed[file.type]||file.size>2097152)throw new Error("JPG, PNG বা WebP ছবি দিন (সর্বোচ্চ ২ MB)।");
    const path=userId+"/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+"."+allowed[file.type];
    const base=String(window.SUPABASE_URL||"").replace(/\/$/,"");
    const headers={apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token};
    const uploaded=await fetch(base+"/storage/v1/object/member-avatars/"+path,{method:"POST",headers:{...headers,"Content-Type":file.type,"x-upsert":"false"},body:file});
    if(!uploaded.ok)throw new Error("ছবি আপলোড হয়নি: "+(await uploaded.text()).slice(0,200));
    const saved=await fetch(base+"/rest/v1/rpc/qss_set_member_avatar",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({p_avatar_path:path})});
    if(!saved.ok){
      await fetch(base+"/storage/v1/object/member-avatars/"+path,{method:"DELETE",headers}).catch(()=>{});
      throw new Error("প্রোফাইল সংরক্ষণ হয়নি: "+(await saved.text()).slice(0,180));
    }
    const previous=cache.profile?.avatar_path;
    cache.profile={...cache.profile,avatar_path:path};
    renderMemberProfile();
    if(previous){
      const oldPath=String(previous).split("/").map(encodeURIComponent).join("/");
      fetch(base+"/storage/v1/object/member-avatars/"+oldPath,{method:"DELETE",headers}).catch(()=>{});
    }
    status("member-avatar-status","প্রোফাইল ছবি পরিবর্তন হয়েছে।");
  }

  function renderMemberProfile(){
    const p=cache.profile||{},name=p.name||window.getMemberSession?.()?.user?.user_metadata?.full_name||"সদস্য";
    const put=(id,value)=>{const el=$(id);if(el)el.textContent=value||"—";};
    put("member-profile-name",name);put("member-profile-code",p.member_code||p.code);put("member-profile-mobile",p.mobile);
    put("member-profile-email",p.email);put("member-profile-username",p.username);put("member-profile-marhala",p.marhala);
    const state=String(p.status||"অবস্থা যাচাই হয়নি").toLowerCase();
    put("member-profile-status",({approved:"অনুমোদিত",pending:"যাচাইাধীন",rejected:"প্রত্যাখ্যাত"}[state]||p.status||"অবস্থা যাচাই হয়নি"));
    put("member-profile-since",p.created_date?new Date(p.created_date).toLocaleDateString("bn-BD",{year:"numeric",month:"long",day:"numeric"}):"—");
    const img=$("member-profile-avatar"),fallback=$("member-profile-avatar-fallback");
    if(fallback)fallback.textContent=Array.from(name.trim())[0]||"স";
    if(img&&fallback){
      img.onload=()=>{img.hidden=false;fallback.hidden=true;};
      img.onerror=()=>{img.hidden=true;fallback.hidden=false;};
      if(p.avatar_path&&window.SUPABASE_URL){
        const path=String(p.avatar_path).split("/").map(encodeURIComponent).join("/");
        img.src=String(window.SUPABASE_URL).replace(/\/$/,"")+"/storage/v1/object/public/member-avatars/"+path;
      }else{img.removeAttribute("src");img.hidden=true;fallback.hidden=false;}
    }
  }
  function renderAll(){
    renderMemberProfile();
    const p=cache.profile||{};
    const name=p.name||window.getMemberSession?.()?.user?.user_metadata?.full_name||"সদস্য";
    const code=p.member_code||p.code||"—";
    if($("member-welcome"))$("member-welcome").textContent="স্বাগতম, "+name;
    if($("member-summary"))$("member-summary").innerHTML='<b>সদস্য আইডি:</b> '+esc(code)+'　<span class="badge">'+esc(p.status||"অবস্থা যাচাই হয়নি")+'</span>'+
      (p.rejection_reason?'<p>'+esc(p.rejection_reason)+'</p>':"");
    if($("member-overview-name"))$("member-overview-name").textContent=name;
    if($("member-overview-code"))$("member-overview-code").textContent="সদস্য আইডি: "+code;
    if($("member-overview-answer-total"))$("member-overview-answer-total").textContent=cache.submissions.length.toLocaleString("bn-BD");
    if($("member-overview-answer-approved"))$("member-overview-answer-approved").textContent=cache.submissions.filter(x=>x.status==="approved").length.toLocaleString("bn-BD");
    if($("member-overview-answer-pending"))$("member-overview-answer-pending").textContent=cache.submissions.filter(x=>["pending","draft"].includes(x.status)).length.toLocaleString("bn-BD");
    if($("member-overview-order-total"))$("member-overview-order-total").textContent=(cache.orders.length+cache.paperPurchases.length+cache.volumePurchases.length).toLocaleString("bn-BD");
    if($("member-overview-download-total"))$("member-overview-download-total").textContent=cache.downloads.length.toLocaleString("bn-BD");
    renderMemberActivity(); renderMemberEarnings();
    renderSelects(); renderSubmissions(); renderDemands(); renderOrders(); renderPastPapers(); renderVolumes();
    renderMarketplace(); renderQuestions(); renderInvoices(); renderNotifications(); renderTickets();
    renderFavorites(); renderDownloads(); renderPracticeHistory(); renderPaymentInstructions();
    renderBooks(); renderLibrary(); renderPublishedQuestions(); renderNotices();
  }

  let selectEventsBound=false;
  function renderSelects(){
    const boardRows=cache.boards;
    ["past-board","qvol-board","avol-board","ans-board","demand-board","paper-board"].forEach(id=>opts($(id),boardRows,"board_name","board_name","সকল বোর্ড"));
    const years=[...new Set(cache.pastPapers.map(x=>x.exam_year).concat(cache.volumes.map(x=>x.exam_year)).filter(Boolean))].sort().reverse().map(x=>({v:x}));
    ["past-year","qvol-year","avol-year","ans-year"].forEach(id=>opts($(id),years,"v","v","সকল সন"));
    const genderRows=[{value:"male",label:"ছাত্র মাদরাসা"},{value:"female",label:"ছাত্রী মাদরাসা"}];
    ["past-gender","qvol-gender","avol-gender","ans-gender"].forEach(id=>opts($(id),genderRows,"value","label","মাদরাসার ধরন নির্বাচন করুন"));
    const marketplaceRows=cache.listingAnswers||[];
    [["avm-year","exam_year","সকল সন"],["avm-board","board_name","সকল বোর্ড"],["avm-gender","madrasa_gender","সকল মাদরাসার ধরন"],["avm-class","class_name","সকল শ্রেণি"],["avm-subject","subject_name","সকল বিষয়"]].forEach(([id,key,first])=>{
      const values=[...new Set(marketplaceRows.map(x=>x[key]).filter(Boolean))].sort((x,y)=>String(x).localeCompare(String(y),"bn"));
      opts($(id),values.map(value=>({value})),"value","value",first);
    });
    if(!selectEventsBound){
      ["past-board","qvol-board","avol-board","ans-board","demand-board","paper-board"].forEach(id=>$(id)?.addEventListener("change",()=>refreshClasses(id)));
      ["past-gender","qvol-gender","avol-gender","ans-gender","demand-gender","paper-gender"].forEach(id=>$(id)?.addEventListener("change",()=>refreshClasses(id)));
      const classBoardMap={"past-class":"past-board","avol-class":"avol-board","ans-class":"ans-board","demand-class":"demand-board","paper-class":"paper-board"};
      Object.entries(classBoardMap).forEach(([classId,boardId])=>$(classId)?.addEventListener("change",()=>refreshSubjects(boardId)));
      ["qvol-class","qvol-gender"].forEach(id=>$(id)?.addEventListener("change",renderQuestionVolumeSubjects));
      ["avm-year","avm-board","avm-gender","avm-class","avm-subject"].forEach(id=>$(id)?.addEventListener("change",renderMarketplace));
      $("ans-year")?.addEventListener("change",updateAnswerMode);
      $("ans-subject")?.addEventListener("change",updateAnswerMode);
      $("ans-type")?.addEventListener("change",updateAnswerMode);
      $("ans-mode")?.addEventListener("change",toggleAnswerMode);
      $("paper-subject")?.addEventListener("change",updatePaperPrice);
      ["past-year","past-board","past-gender","past-class","past-subject","qvol-year","qvol-board","qvol-gender","qvol-class","avol-year","avol-board","avol-gender","avol-class","avol-subject"].forEach(id=>$(id)?.addEventListener("change",()=>{renderPastPapers();renderVolumes();}));
      selectEventsBound=true;
    }
    refreshClasses("past-board");refreshClasses("qvol-board");refreshClasses("avol-board");refreshClasses("ans-board");refreshClasses("demand-board");refreshClasses("paper-board");
    renderQuestionVolumeSubjects();
    updateAnswerMode();
  }
  function genderFor(id){
    const map={"past-board":"past-gender","qvol-board":"qvol-gender","avol-board":"avol-gender","ans-board":"ans-gender","demand-board":"demand-gender","paper-board":"paper-gender"};
    return $(map[id])?.value||"";
  }
  function classFor(id){
    const map={"past-board":"past-class","qvol-board":"qvol-class","avol-board":"avol-class","ans-board":"ans-class","demand-board":"demand-class","paper-board":"paper-class"};
    return $(map[id]);
  }
  function subjectFor(id){
    const map={"past-board":"past-subject","avol-board":"avol-subject","ans-board":"ans-subject","demand-board":"demand-subject","paper-board":"paper-subject"};
    return $(map[id]);
  }
  function refreshClasses(boardId){
    const board=$(boardId)?.value||"",gender=genderFor(boardId),el=classFor(boardId);
    if(!el)return;
    const genderMap={"past-board":"past-gender","qvol-board":"qvol-gender","avol-board":"avol-gender","ans-board":"ans-gender","demand-board":"demand-gender","paper-board":"paper-gender"};
    const genderEl=$(genderMap[boardId]);if(genderEl)genderEl.disabled=!board;
    const rows=cache.classes.filter(x=>(!board||x.board_name===board)&&(!gender||x.madrasa_gender===gender||x.madrasa_gender==="both"));
    opts(el,rows,"class_name","class_name","শ্রেণি নির্বাচন করুন");
    el.disabled=!rows.length;
    refreshSubjects(boardId);
  }
  function renderQuestionVolumeSubjects(){
    const board=$("qvol-board")?.value||"",gender=$("qvol-gender")?.value||"",klass=$("qvol-class")?.value||"",group=$("qvol-subject-options");
    if(!group)return;
    const rows=cache.subjects.filter(x=>(!board||x.board===board)&&(!gender||x.madrasa_gender===gender||x.madrasa_gender==="both")&&(!klass||x.class_name===klass));
    const selected=new Set([...group.querySelectorAll("input:checked")].map(x=>x.value));
    group.innerHTML=rows.map(x=>'<label style="display:inline-flex;gap:6px;margin:4px 10px 4px 0"><input type="checkbox" value="'+esc(x.subject_name)+'" '+(selected.has(x.subject_name)?"checked":"")+' > '+esc(x.subject_name)+'</label>').join("")||'<small class="sub">আগে জামাত নির্বাচন করুন।</small>';
    group.querySelectorAll("input").forEach(x=>x.addEventListener("change",renderVolumes));
  }
  function refreshSubjects(boardId){
    const board=$(boardId)?.value||"",gender=genderFor(boardId),klass=classFor(boardId)?.value||"",el=subjectFor(boardId);
    if(boardId==="qvol-board"){renderQuestionVolumeSubjects();return;}
    if(!el)return;
    const rows=cache.subjects.filter(x=>(!board||x.board===board)&&(!gender||x.madrasa_gender===gender)&&(!klass||x.class_name===klass));
    opts(el,rows,"subject_id","subject_name","বিষয় / কিতাব নির্বাচন করুন");
    el.disabled=!klass||!rows.length;
    if(boardId==="ans-board")updateAnswerMode();
    if(boardId==="paper-board")updatePaperPrice();
  }


  const activityStyle=document.createElement("style");activityStyle.textContent=".qss-member-activity{margin-top:18px;padding:12px;border:1px solid var(--line,#dce8e1);border-radius:12px;background:var(--surface,#fff)}.qss-activity-legend{display:flex;gap:12px;flex-wrap:wrap;font-size:11px;margin:6px 0 10px}.qss-activity-legend span:nth-child(1){color:#16835b}.qss-activity-legend span:nth-child(2){color:#397bbd}.qss-activity-legend span:nth-child(3){color:#a66b22}.qss-activity-total{font-size:12px;margin-bottom:8px;color:var(--muted,#66766d)}.qss-activity-months{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;min-height:118px}.qss-activity-month{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px;min-width:0}.qss-activity-bars{height:92px;width:100%;display:flex;align-items:flex-end;justify-content:center;gap:3px;border-bottom:1px solid var(--line,#dce8e1)}.qss-activity-bars i{display:block;width:18%;min-width:4px;border-radius:4px 4px 0 0}.qss-activity-bars i.answer{background:#16835b}.qss-activity-bars i.download{background:#397bbd}.qss-activity-bars i.practice{background:#c58a35}.qss-activity-month small{font-size:11px}@media(max-width:420px){.qss-activity-months{gap:4px}.qss-activity-bars{gap:2px}.qss-activity-month small{font-size:10px}}";document.head.appendChild(activityStyle);
  const progressStyle=document.createElement("style");progressStyle.textContent=".qss-submission-progress{display:flex;gap:7px;align-items:center;margin:12px 0;flex-wrap:wrap}.qss-submission-progress span{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--muted,#687b70);font-weight:700}.qss-submission-progress span i{font-style:normal;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;border:1px solid var(--line,#d8e4dc);background:var(--surface-soft,#f5f8f6)}.qss-submission-progress span.done{color:#147a50}.qss-submission-progress span.done i{background:#e4f5eb;border-color:#8bcaa6;color:#116b43}.qss-submission-progress span.current{color:var(--ink,#203b30)}.qss-submission-progress span.current i{border:2px solid #27835b}";document.head.appendChild(progressStyle);
  function memberEarningsInvoice(autoPrint=false){
    const earnings=cache.earnings||[],withdrawals=(cache.withdrawals||[]).filter(x=>x.status==="paid");
    const total=earnings.reduce((n,x)=>n+Number(x.amount||0),0);
    const withdrawn=withdrawals.reduce((n,x)=>n+Number(x.amount||0),0);
    const fund=total-withdrawn;
    const profile=cache.profile||{};
    const memberName=profile.name||window.getMemberSession?.()?.user?.user_metadata?.full_name||"সদস্য";
    const memberCode=profile.member_code||profile.code||userId.slice(-8).toUpperCase();
    const invoiceNo="QSS-AY-"+String(memberCode).replace(/[^a-z0-9]/gi,"").slice(-8).toUpperCase().padStart(8,"0");
    const money=n=>Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
    const rows=[...earnings.map(x=>({date:x.created_at,detail:[x.class_name,x.subject_name,(Number(x.question_count||1))+"টি অনুমোদিত প্রশ্ন",x.transaction_code].filter(Boolean).join(" • "),deposit:Number(x.amount||0),withdraw:0})),...withdrawals.map(x=>({date:x.paid_at||x.requested_at,detail:["উত্তোলন",x.payout_method,x.payout_reference].filter(Boolean).join(" • "),deposit:0,withdraw:Number(x.amount||0)}))].sort((a,b)=>new Date(a.date||0)-new Date(b.date||0));
    const w=window.open("","_blank");if(!w){alert("ইনভয়েস দেখতে পপ-আপ অনুমতি দিন।");return;}
    const body=rows.length?rows.map((x,i)=>'<tr><td>'+String(i+1)+'</td><td>'+esc(date(x.date))+'</td><td>'+esc(x.detail||"—")+'</td><td class="amount">'+(x.deposit?'৳'+money(x.deposit):'—')+'</td><td class="amount">'+(x.withdraw?'৳'+money(x.withdraw):'—')+'</td></tr>').join(""):'<tr><td colspan="5" class="empty">এখনো কোনো আয় বা উত্তোলনের লেনদেন নেই।</td></tr>';
    const issued=new Date().toLocaleString("en-GB",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:true});
    const origin=location.origin;
    w.document.write('<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(invoiceNo)+'</title><style>*{box-sizing:border-box}body{position:relative;max-width:920px;margin:28px auto;padding:0 24px;font:14px/1.5 Arial,"Noto Sans Bengali",sans-serif;color:#172b25}body:before{content:"";position:fixed;inset:0;background:url("'+origin+'/favicon.svg") center/320px no-repeat;opacity:.06;z-index:-1}header{display:flex;align-items:center;gap:14px;border-bottom:2px solid #17664e;padding-bottom:15px}header img{width:62px;height:62px}h1{margin:0;color:#17664e;font-size:25px}header p{margin:3px 0;color:#60746a}.meta{display:flex;justify-content:space-between;gap:15px;flex-wrap:wrap;margin:18px 0}.member{padding:12px;border:1px solid #d8e2dc;border-radius:8px;background:#f7faf8;margin-bottom:15px}.member b{display:inline-block;min-width:100px}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid #ccd8d2;padding:9px 8px;text-align:left;vertical-align:top}th{background:#eef5f1;color:#234b39}.amount{text-align:right;white-space:nowrap}.totals{margin:18px 0 0 auto;width:min(100%,420px)}.totals div{display:flex;justify-content:space-between;gap:14px;padding:8px 10px;border-bottom:1px solid #dbe5df}.totals .fund{font-size:18px;font-weight:800;color:#155b43;background:#eff7f1}.words{padding:12px;margin-top:12px;background:#f3f8f4;border-left:4px solid #18835d;text-align:right}.note{margin-top:18px;padding:10px;border:1px dashed #9aafa2;color:#53685d;font-size:12px}.foot{text-align:center;margin-top:25px;padding-top:12px;border-top:1px solid #dbe5df;color:#68786f;font-size:12px}@media(max-width:600px){body{padding:0 10px;margin:15px auto;font-size:12px}th,td{padding:6px 4px;font-size:11px}h1{font-size:20px}}@media print{body{margin:0 auto;padding:0 10mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}.no-print{display:none}}</style></head><body><header><img src="'+origin+'/favicon.svg" alt="QSS"><div><h1>QSS — আয় ইনভয়েস</h1><p>সদস্যের পারিশ্রমিক জমা ও উত্তোলনের হিসাব বিবরণী</p></div></header><div class="meta"><div><b>ইনভয়েস নম্বর:</b> '+esc(invoiceNo)+'<br><b>ইস্যুর তারিখ:</b> '+esc(issued)+'</div><div><b>হিসাবের ধরন:</b> আয় ও তহবিল বিবরণী<br><b>মুদ্রা:</b> বাংলাদেশি টাকা (BDT)</div></div><div class="member"><b>সদস্যের নাম:</b> '+esc(memberName)+'<br><b>সদস্য আইডি:</b> '+esc(memberCode)+'</div><table><thead><tr><th style="width:5%">নং</th><th style="width:17%">তারিখ</th><th>বিবরণ</th><th style="width:17%">জমা (৳)</th><th style="width:17%">উত্তোলন (৳)</th></tr></thead><tbody>'+body+'</tbody></table><div class="totals"><div><span>মোট আয় / জমা</span><b>৳'+money(total)+'</b></div><div><span>মোট উত্তোলন</span><b>৳'+money(withdrawn)+'</b></div><div class="fund"><span>বর্তমান তহবিল</span><b>৳'+money(fund)+'</b></div></div><div class="words"><b>কথায়:</b> '+esc(qssMoneyInWords(fund))+'</div><div class="note">নোট: উত্তোলন কলামে কেবল পরিশোধিত উত্তোলন দেখানো হয়েছে। আবেদনাধীন উত্তোলন পরিশোধ না হওয়া পর্যন্ত বর্তমান তহবিল থেকে বাদ দেওয়া হয়নি।</div><div class="foot">QSS • Questions Solve Site<br>এটি স্বয়ংক্রিয়ভাবে তৈরি আয় ইনভয়েস।</div><div class="no-print" style="text-align:center;margin:18px"><button onclick="window.print()" style="padding:10px 22px;border:0;border-radius:8px;background:#17664e;color:white;font-weight:bold;cursor:pointer">🖨️ প্রিন্ট / PDF সংরক্ষণ</button></div></body></html>');
    w.document.close();w.focus();if(autoPrint)setTimeout(()=>w.print(),350);
  }
  function renderMemberEarnings(){
    const history=$("member-earnings-history"),withdrawalsHost=$("member-withdrawal-history");
    if(!history||!withdrawalsHost)return;
    const earnings=cache.earnings||[],withdrawals=cache.withdrawals||[];
    const total=earnings.reduce((sum,x)=>sum+Number(x.amount||0),0);
    const pending=withdrawals.filter(x=>["pending","approved"].includes(x.status)).reduce((sum,x)=>sum+Number(x.amount||0),0);
    const paid=withdrawals.filter(x=>x.status==="paid").reduce((sum,x)=>sum+Number(x.amount||0),0);
    const available=Math.max(0,total-pending-paid);
    const money=n=>"৳"+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
    [["member-earnings-total",total],["member-earnings-available",available],["member-earnings-pending",pending],["member-earnings-paid",paid]].forEach(([id,n])=>{if($(id))$(id).textContent=money(n);});
    history.innerHTML=earnings.length?'<table class="member-overview-table"><thead><tr><th>তারিখ</th><th>জামাত</th><th>বিষয়</th><th>প্রশ্ন</th><th>হার</th><th>মোট</th><th>লেনদেন</th></tr></thead><tbody>'+earnings.map(x=>'<tr><td>'+date(x.created_at)+'</td><td>'+esc(x.class_name)+'</td><td>'+esc(x.subject_name)+'</td><td>'+Number(x.question_count||1)+'</td><td>'+money(x.rate_snapshot)+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.transaction_code)+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">এখনো কোনো পারিশ্রমিক জমা হয়নি। উত্তরপত্র অনুমোদিত হলে এখানে দেখা যাবে।</div>';
    const labels={pending:"যাচাইাধীন",approved:"অনুমোদিত",rejected:"বাতিল",paid:"পরিশোধিত"};
    withdrawalsHost.innerHTML=withdrawals.length?'<table class="member-overview-table"><thead><tr><th>তারিখ</th><th>আবেদন নম্বর</th><th>পরিমাণ</th><th>মাধ্যম</th><th>অবস্থা</th><th>রেফারেন্স</th></tr></thead><tbody>'+withdrawals.map(x=>'<tr><td>'+date(x.requested_at)+'</td><td>'+esc(x.request_code)+'</td><td>'+money(x.amount)+'</td><td>'+esc(x.payout_method)+'</td><td>'+labels[x.status]+'</td><td>'+esc(x.payout_reference||"—")+'</td></tr>').join("")+'</tbody></table>':'<div class="empty">এখনো কোনো উত্তোলনের আবেদন করেননি।</div>';
    renderMemberEarningNotes();
  }
  function renderMemberEarningNotes(){
    const host=$("member-earning-notes-list");if(!host)return;
    const notes=cache.earningNotes||[];
    host.innerHTML=notes.length?notes.map(n=>'<article class="qss-earning-note '+(n.read_at?"":"unread")+'"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>'+esc(n.title)+'</b><small>'+date(n.created_at)+'</small></div><p>'+esc(n.message)+'</p><small>'+(n.read_at?"পঠিত":"নতুন নোট")+'</small>'+(n.read_at?"":' <button type="button" class="btn btn-soft btn-small" data-read-earning-note="'+esc(n.note_id)+'">পড়েছি</button>')+'</article>').join(""):'<div class="empty">এখনো প্রশাসনের কোনো নোট নেই। নতুন মন্তব্য এলে এখানে দেখা যাবে।</div>';
  }
  document.addEventListener("click",async event=>{
    const button=event.target.closest?.("[data-read-earning-note]");
    if(!button)return;
    button.disabled=true;
    try{
      await api("rpc/qss_member_mark_earning_note_read","POST","",{p_note_id:button.dataset.readEarningNote},false);
      const note=cache.earningNotes.find(x=>x.note_id===button.dataset.readEarningNote);
      if(note)note.read_at=new Date().toISOString();
      renderMemberEarningNotes();
    }catch(error){button.disabled=false;alert(error.message||"নোটের অবস্থা হালনাগাদ হয়নি।");}
  });
  $("member-earning-notes-refresh")?.addEventListener("click",async()=>{
    const host=$("member-earning-notes-list");if(host)host.innerHTML='<div class="empty">নোট লোড হচ্ছে...</div>';
    cache.earningNotes=await loadRows("qss_member_earning_notes",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"}));
    renderMemberEarningNotes();
  });
  document.addEventListener("submit",async event=>{
    if(event.target.id!=="member-earnings-withdraw-form")return;
    event.preventDefault();
    const amount=Number($("member-earnings-withdraw-amount")?.value||0),method=$("member-earnings-withdraw-method")?.value,account=$("member-earnings-withdraw-account")?.value.trim();
    if(!amount||amount<=0||!method||!account)return alert("সঠিক পরিমাণ, মাধ্যম ও অ্যাকাউন্ট তথ্য দিন।");
    const submit=event.target.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
    try{
      await api("rpc/qss_request_earning_withdrawal","POST","",{p_amount:amount,p_payout_method:method,p_payout_account:account},false);
      event.target.reset();
      const [earnings,withdrawals]=await Promise.all([
        loadRows("qss_member_earnings",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"})),
        loadRows("qss_withdrawal_requests",qs({select:"*",user_id:"eq."+userId,order:"requested_at.desc"}))
      ]);
      cache.earnings=earnings;cache.withdrawals=withdrawals;renderMemberEarnings();
      alert("উত্তোলনের আবেদন জমা হয়েছে। প্রশাসনের যাচাই শেষে পরিশোধ করা হবে。");
    }catch(error){alert(error.message||String(error));}
    finally{if(submit)submit.disabled=false;}
  });
  function renderMemberActivity(){
    const host=$("member-activity-chart");if(!host)return;
    const now=new Date(),months=[];
    for(let offset=5;offset>=0;offset--){
      const d=new Date(now.getFullYear(),now.getMonth()-offset,1);
      months.push({year:d.getFullYear(),month:d.getMonth(),label:d.toLocaleDateString("en-US",{month:"short"})});
    }
    const countInMonth=(rows,key,month)=>rows.filter(row=>{
      const d=new Date(row[key]||row.created_at||0);
      return !Number.isNaN(d.getTime())&&d.getFullYear()===month.year&&d.getMonth()===month.month;
    }).length;
    const values=months.map(m=>({label:m.label,answers:countInMonth(cache.submissions,"created_at",m),downloads:countInMonth(cache.downloads,"created_at",m),practice:countInMonth(cache.practiceHistory,"created_at",m)}));
    const max=Math.max(1,...values.flatMap(x=>[x.answers,x.downloads,x.practice]));
    const totals=values.reduce((a,x)=>({answers:a.answers+x.answers,downloads:a.downloads+x.downloads,practice:a.practice+x.practice}),{answers:0,downloads:0,practice:0});
    host.innerHTML='<div class="qss-activity-total">মোট: উত্তরপত্র '+totals.answers+' • ডাউনলোড '+totals.downloads+' • অনুশীলন '+totals.practice+'</div><div class="qss-activity-months">'+values.map(x=>'<div class="qss-activity-month"><div class="qss-activity-bars"><i class="answer" style="height:'+(x.answers?Math.max(4,x.answers/max*100):0)+'%" title="উত্তরপত্র: '+x.answers+'"></i><i class="download" style="height:'+(x.downloads?Math.max(4,x.downloads/max*100):0)+'%" title="ডাউনলোড: '+x.downloads+'"></i><i class="practice" style="height:'+(x.practice?Math.max(4,x.practice/max*100):0)+'%" title="অনুশীলন: '+x.practice+'"></i></div><small>'+x.label+'</small></div>').join("")+'</div>';
  }
  function renderSubmissions(){
    const host=$("my-answer-submissions");if(!host)return;
    if(!cache.submissions.length){empty(host,"এখনো কোনো উত্তরপত্র জমা দেননি।");return;}
    const stages=["জমা","যাচাই","অনুমোদন"];
    host.innerHTML=cache.submissions.map(s=>{
      const state=String(s.status||"").toLowerCase();
      const isDraft=state==="draft";
      const isApproved=["approved","published","completed"].includes(state);
      const isReview=["pending","submitted","reviewing","under_review","in_review","revision_requested","needs_revision","resubmitted"].includes(state);
      const isRejected=["rejected","declined"].includes(state);
      const active=isApproved?3:isReview||isRejected?2:isDraft?0:1;
      const progress=isDraft
        ? '<p class="sub">খসড়া • এখনো চূড়ান্তভাবে জমা দেওয়া হয়নি</p>'
        : '<div class="qss-submission-progress" role="group" aria-label="উত্তরপত্রের অগ্রগতি">'+stages.map((label,i)=>'<span class="'+(i<active?"done":i===active-1?"current":"")+'"><i>'+(i<active?"✓":String(i+1))+'</i>'+label+'</span>').join("")+'</div>';
      const stateLabel=isApproved?"অনুমোদিত":isRejected?"প্রত্যাখ্যাত":isReview?(state==="revision_requested"||state==="needs_revision"?"সংশোধন প্রয়োজন":"যাচাইাধীন"):isDraft?"খসড়া":esc(s.status||"অবস্থা অজানা");
      return '<article class="paper-order-card"><h4>'+esc(s.subject_name)+' • '+esc(s.exam_year)+'</h4><p class="sub">'+esc(s.board_name||"")+' • '+esc(s.class_name)+' • '+esc(s.answer_type)+'</p>'+progress+'<p>অবস্থা: <b>'+stateLabel+'</b> '+(s.answer_code?'• কোড: '+esc(s.answer_code):"")+'</p><p class="sub">'+date(s.created_at)+'</p>'+(s.admin_note?'<p>'+esc(s.admin_note)+'</p>':"")+((s.pdf_path||s.submission_mode==="typed")?'<button class="btn btn-soft btn-small" data-own-answer="'+esc(s.submission_id)+'">উত্তরপত্র দেখুন</button>':"")+(isDraft?'<button class="btn btn-soft btn-small" data-resume-draft="'+esc(s.submission_id)+'">খসড়া চালু করুন</button>':"")+'</article>';
    }).join("");
  }
  function renderDemands(){
    const host=$("member-demand-list");if(!host)return;
    if(!cache.demands.length){empty(host,"এখনো কোনো চাহিদা জমা দেননি।");return;}
    host.innerHTML=cache.demands.map(x=>{
      const listing=cache.listings.find(l=>l.listing_id===x.listing_id);
      const request=cache.answerRequests.find(r=>r.listing_id===x.listing_id);
      const access=cache.purchasesAccess.find(a=>a.listing_id===x.listing_id);
      const payment=listing?(access?'<button class="btn btn-primary btn-small" data-answer-open="'+esc(listing.submission_id)+'">উত্তরপত্র খুলুন</button>':request?.status==="pending"?"পেমেন্ট যাচাইাধীন":request?.status==="rejected"?"অনুরোধ প্রত্যাখ্যাত • প্রশাসনের সঙ্গে যোগাযোগ করুন":'<button class="btn btn-primary btn-small" data-demand-buy="'+esc(listing.listing_id)+'">মূল্য পরিশোধ করুন</button>'):"";
      return '<article class="paper-order-card"><b>'+esc(x.subject_name)+'</b><p>'+esc(x.exam_year)+' • '+esc(x.board_name)+' • '+esc(x.class_name)+'</p><p>অবস্থা: '+esc(x.status)+' '+(x.price!=null?'• মূল্য: '+money(x.price):"")+'</p>'+payment+(x.admin_note?'<p>'+esc(x.admin_note)+'</p>':"")+'<small>'+date(x.created_at)+'</small></article>';
    }).join("");
  }
  function renderOrders(){
    const host=$("member-paper-orders-list");if(host){
      const rows=cache.orders;
      host.innerHTML=rows.length?rows.map(x=>'<article class="paper-order-card"><b>'+esc(x.subject_name)+'</b><p>'+esc(x.order_code||x.display_order_no||"অর্ডার")+' • '+money(x.amount)+'</p><p>অবস্থা: '+esc(x.status)+'</p>'+(x.admin_note?'<p>'+esc(x.admin_note)+'</p>':"")+(x.file_path&&x.status==="approved"?'<button class="btn btn-soft btn-small" data-question-order="'+esc(x.order_id)+'">PDF ডাউনলোড</button>':"")+'</article>').join(""):'<div class="empty">কোনো অর্ডার নেই।</div>';
    }
    const list=$("member-invoice-list");
    if(list&&cache.invoices.length)renderInvoices();
  }
  function renderPastPapers(){
    const host=$("past-paper-list");if(!host)return;
    const f={exam_year:$("past-year")?.value,board_name:$("past-board")?.value,madrasa_gender:$("past-gender")?.value,class_name:$("past-class")?.value,subject_name:$("past-subject")?.value};
    const rows=cache.pastPapers.filter(x=>Object.entries(f).every(([k,v])=>!v||String(x[k]||"")===v));
    host.innerHTML=rows.length?rows.map(x=>{
      const purchase=cache.paperPurchases.find(p=>p.paper_id===x.paper_id&&p.status==="approved");
      const pending=cache.paperPurchases.some(p=>p.paper_id===x.paper_id&&p.status==="pending");
      return '<article class="paper-order-card"><h4>'+esc(x.title||x.subject_name)+'</h4><p>'+esc(x.exam_year)+' • '+esc(x.board_name||"")+' • '+esc(x.class_name)+' • '+esc(x.subject_name)+'</p><b>'+ (Number(x.price)>0?money(x.price):"বিনামূল্যে")+'</b><p>'+(Number(x.price)===0||purchase?'<button class="btn btn-primary btn-small" data-past-download="'+esc(x.paper_id)+'">PDF দেখুন / ডাউনলোড</button>':pending?'পেমেন্ট যাচাইাধীন':'<button class="btn btn-primary btn-small" data-past-buy="'+esc(x.paper_id)+'">ক্রয় করুন</button>')+'</p><button class="btn btn-soft btn-small" data-favorite-type="past_paper" data-favorite-id="'+esc(x.paper_id)+'">☆ সংরক্ষণ</button></article>';
    }).join(""):'<div class="empty">নির্বাচিত শর্তে কোনো প্রশ্নপত্র পাওয়া যায়নি।</div>';
  }
  function renderVolumes(){
    const q=$("question-volume-list"),a=$("answer-volume-list");
    const render=(host,type,filters)=>{
      if(!host)return;
      const chosen=type==="question"?[...document.querySelectorAll("#qvol-subject-options input:checked")].map(x=>x.value):[];
      const rows=cache.volumes.filter(v=>v.volume_type===type&&Object.entries(filters).every(([k,val])=>!val||!v[k]||String(v[k])===val)&&(!chosen.length||type!=="question"||(chosen.includes(String(v.subject_name||""))||cache.volumeItems.some(i=>i.volume_id===v.volume_id&&chosen.includes(String(cache.pastPapers.find(p=>p.paper_id===i.paper_id)?.subject_name||""))))));
      host.innerHTML=rows.length?rows.map(v=>{
        const purchase=cache.volumePurchases.find(p=>p.volume_id===v.volume_id&&p.status==="approved");
        const pending=cache.volumePurchases.some(p=>p.volume_id===v.volume_id&&p.status==="pending");
        return '<article class="paper-order-card"><h4>'+esc(v.title)+'</h4><p>'+esc(v.exam_year)+' • '+esc(v.board_name||"")+' • '+esc(v.class_name)+' • '+esc(v.subject_name||"")+'</p><b>'+money(v.price)+'</b><p>'+(Number(v.price)===0||purchase?'<button class="btn btn-primary btn-small" data-volume-open="'+esc(v.volume_id)+'">ভলিউম খুলুন</button>':pending?'পেমেন্ট যাচাইাধীন':'<button class="btn btn-primary btn-small" data-volume-buy="'+esc(v.volume_id)+'">ভলিউম ক্রয় করুন</button>')+'</p><button class="btn btn-soft btn-small" data-favorite-type="volume" data-favorite-id="'+esc(v.volume_id)+'">☆ সংরক্ষণ</button></article>';
      }).join(""):'<div class="empty">কোনো প্রকাশিত ভলিউম পাওয়া যায়নি।</div>';
    };
    render(q,"question",{exam_year:$("qvol-year")?.value,board_name:$("qvol-board")?.value,madrasa_gender:$("qvol-gender")?.value,class_name:$("qvol-class")?.value});
    render(a,"answer",{exam_year:$("avol-year")?.value,board_name:$("avol-board")?.value,madrasa_gender:$("avol-gender")?.value,class_name:$("avol-class")?.value,subject_name:$("avol-subject")?.value});
  }
  function renderMarketplace(){
    const host=$("answer-purchase-listings");if(!host)return;
    const f={exam_year:$("avm-year")?.value,board_name:$("avm-board")?.value,madrasa_gender:$("avm-gender")?.value,class_name:$("avm-class")?.value};
    const subj=$("avm-subject");
    if(subj&&subj.options.length<=1){const subjects=[...new Set(cache.listingAnswers.map(x=>x.subject_name).filter(Boolean))].sort().map(x=>({name:x}));opts(subj,subjects,"name","name","সকল বিষয়");}
    f.subject_name=subj?.value||"";
    const rows=cache.listings.filter(l=>(String(l.status||"").toLowerCase()==="approved"||l.seller_id===userId)).filter(l=>{const s=cache.listingAnswers.find(x=>x.submission_id===l.submission_id);return s&&Object.entries(f).every(([k,v])=>!v||String(s[k]||"")===v);});
    host.innerHTML=rows.length?rows.map(l=>{
      const s=cache.listingAnswers.find(x=>x.submission_id===l.submission_id);
      const access=cache.purchasesAccess?.some(x=>x.listing_id===l.listing_id);
      const request=cache.answerRequests?.find(x=>x.listing_id===l.listing_id);
      const own=l.seller_id===userId;
      const action=own?"আপনার প্রকাশিত উত্তরপত্র":access?'<button class="btn btn-primary btn-small" data-answer-open="'+esc(l.submission_id)+'">উত্তরপত্র খুলুন</button>':request?.status==="pending"?"আপনার পেমেন্ট যাচাইাধীন":request?.status==="rejected"?"অনুরোধ প্রত্যাখ্যাত • প্রশাসনের সঙ্গে যোগাযোগ করুন":'<button class="btn btn-primary btn-small" data-answer-buy="'+esc(l.listing_id)+'">ক্রয় / পেমেন্ট</button>';
      return '<article class="paper-order-card"><h4>'+esc(s.subject_name)+'</h4><p>'+esc(s.exam_year)+' • '+esc(s.board_name||"")+' • '+esc(s.class_name)+' • '+esc(s.answer_type)+'</p><b>'+money(l.price)+'</b><p>'+action+'</p><button class="btn btn-soft btn-small" data-favorite-type="answer" data-favorite-id="'+esc(l.listing_id)+'">☆ সংরক্ষণ</button></article>';
    }).join(""):'<div class="empty">এখনো কোনো অনুমোদিত উত্তরপত্র প্রকাশিত হয়নি।</div>';
    const ownApproved=cache.submissions.filter(s=>s.status==="approved");
    const listingSelect=$("listing-submission");
    if(listingSelect){
      const current=listingSelect.value;
      listingSelect.innerHTML='<option value="">উত্তরপত্র নির্বাচন করুন</option>'+ownApproved.map(s=>'<option value="'+esc(s.submission_id)+'">'+esc(s.subject_name||"উত্তরপত্র")+' • '+esc(s.exam_year||"")+' • '+esc(s.class_name||"")+'</option>').join("");
      if(ownApproved.some(s=>s.submission_id===current))listingSelect.value=current;
    }
    const sales=$("my-answer-sales");
    const ownListings=cache.listings.filter(l=>l.seller_id===userId);
    if(sales)sales.innerHTML=ownListings.length?ownListings.map(l=>{
      const s=cache.listingAnswers.find(x=>x.submission_id===l.submission_id)||{};
      const label=({approved:"অনুমোদিত • ক্রয়ের জন্য উন্মুক্ত",pending:"অ্যাডমিন অনুমোদনের অপেক্ষায়",rejected:"প্রত্যাখ্যাত"}[String(l.status||"").toLowerCase()]||l.status||"অবস্থা অজানা");
      return '<article class="paper-order-card"><b>'+esc(s.subject_name||"উত্তরপত্র")+' • '+esc(s.exam_year||"")+'</b><p>'+esc(s.board_name||"")+' • '+esc(s.class_name||"")+'</p><p>বিক্রয় মূল্য: '+money(l.price)+' • অবস্থা: '+esc(label)+'</p>'+(l.admin_note?'<p>'+esc(l.admin_note)+'</p>':"")+'</article>';
    }).join(""):'<div class="empty">এখনো কোনো উত্তরপত্র বিক্রির জন্য জমা দেননি।</div>';
    const earnings=$("my-answer-earnings");
    if(earnings)earnings.innerHTML=cache.sellerEarnings.length?cache.sellerEarnings.map(x=>'<article class="paper-order-card"><b>'+money(x.amount)+'</b><p>'+(x.payout_status==="paid"?"পরিশোধিত":"পরিশোধ অপেক্ষমাণ")+' • '+date(x.created_at)+'</p>'+(x.payout_note?'<p>'+esc(x.payout_note)+'</p>':"")+'</article>').join(""):'<div class="empty">এখনো কোনো বিক্রয় আয় নেই।</div>';
    const req=$("my-answer-purchases");
    if(req)req.innerHTML=(cache.answerRequests||[]).length?cache.answerRequests.map(x=>'<p class="paper-order-card">অর্ডার '+esc(x.display_order_no||"")+' • '+money(x.amount)+' • '+esc(x.status)+'</p>').join(""):'<div class="empty">কোনো ক্রয় অনুরোধ নেই।</div>';
    const purchased=$("my-purchased-answers");
    if(purchased)purchased.innerHTML=(cache.purchasesAccess||[]).length?cache.purchasesAccess.map(x=>'<p class="paper-order-card"><button class="btn btn-soft btn-small" data-answer-open="'+esc(x.submission_id)+'">ক্রয়কৃত উত্তরপত্র খুলুন</button></p>').join(""):'<div class="empty">এখনো কোনো উত্তরপত্র ক্রয় করেননি।</div>';
  }
  function renderBooks(){
    const host=$("member-books-list");if(!host)return;
    host.innerHTML=cache.books.length?cache.books.map(b=>{
      let url="";try{const u=new URL(String(b.file_url||""),location.origin);if(["http:","https:"].includes(u.protocol))url=u.href;}catch(_){}
      return '<article class="paper-order-card"><h4>'+esc(b.book_name||"বই")+'</h4>'+(b.category?'<p class="sub">'+esc(b.category)+'</p>':"")+'<b>'+money(b.price)+'</b>'+(url?'<p><a class="btn btn-soft btn-small" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">বই দেখুন / ডাউনলোড</a></p>':"")+'</article>';
    }).join(""):'<div class="empty">এখনো কোনো বই প্রকাশিত হয়নি।</div>';
  }
  function renderLibrary(){
    const host=$("member-library-list");if(!host)return;
    host.innerHTML=cache.library.length?cache.library.map(r=>{
      let url="";try{const u=new URL(String(r.external_url||""),location.origin);if(["http:","https:"].includes(u.protocol))url=u.href;}catch(_){}
      return '<article class="paper-order-card"><h4>'+esc(r.title||"লাইব্রেরি রিসোর্স")+'</h4><p class="sub">'+esc(r.author||"লেখক উল্লেখ নেই")+' • '+esc(r.resource_type||"রিসোর্স")+'</p>'+(r.description?'<p>'+esc(r.description)+'</p>':"")+(url?'<a class="btn btn-soft btn-small" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">রিসোর্স খুলুন</a>':"")+'</article>';
    }).join(""):'<div class="empty">লাইব্রেরিতে এখনো কোনো রিসোর্স প্রকাশিত হয়নি।</div>';
  }
  function renderPublishedQuestions(){
    const host=$("member-published-questions-list");if(!host)return;
    host.innerHTML=cache.publishedQuestions.length?cache.publishedQuestions.filter(q=>String(q.answer||"").trim()).slice(0,50).map(q=>'<article class="paper-order-card"><h4>'+esc(q.question)+'</h4><p class="sub">'+esc(q.name||"প্রশ্নকারী")+(q.marhala?" • "+esc(q.marhala):"")+'</p><div class="notice">'+esc(q.answer)+'</div><small>'+date(q.created_at)+'</small></article>').join(""):'<div class="empty">এখনো কোনো প্রশ্নোত্তর প্রকাশিত হয়নি।</div>';
  }
  function renderNotices(){
    const host=$("member-notice-list");if(!host)return;
    host.innerHTML=cache.notices.length?cache.notices.map(n=>{
      let url="";try{const u=new URL(String(n.link_url||""),location.origin);if(["http:","https:"].includes(u.protocol))url=u.href;}catch(_){}
      return '<article class="paper-order-card"><h4>'+esc(n.title||"QSS নোটিশ")+'</h4>'+(n.body?'<p style="white-space:pre-wrap">'+esc(n.body)+'</p>':"")+(url?'<a class="btn btn-soft btn-small" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">বিস্তারিত</a>':"")+'<small>'+date(n.created_at)+'</small></article>';
    }).join(""):'<div class="empty">এখনো কোনো নোটিশ প্রকাশিত হয়নি।</div>';
  }

  function renderQuestions(){
    const host=$("my-questions");if(!host)return;
    host.innerHTML='<div class="panel-head"><div><h3>❓ আমার প্রশ্ন</h3><p class="sub">প্রশ্ন জমা দিন এবং উত্তর/অবস্থা দেখুন।</p></div></div><form id="member-question-form"><div class="field"><label>প্রশ্ন *</label><textarea id="member-question-text" rows="4" maxlength="5000" required placeholder="আপনার প্রশ্ন লিখুন"></textarea></div><button class="btn btn-primary" type="submit">প্রশ্ন জমা দিন</button><p id="member-question-status" class="status"></p></form><div class="divider"></div><div id="member-question-list"></div>';
    $("member-question-list").innerHTML=cache.questions.length?cache.questions.map(q=>'<article class="paper-order-card"><b>'+esc(q.question)+'</b><p>অবস্থা: '+esc(q.status)+'</p>'+(q.answer?'<div class="notice">'+esc(q.answer)+'</div>':"")+'<small>'+date(q.created_at)+'</small></article>').join(""):'<div class="empty">এখনো কোনো প্রশ্ন জমা দেননি।</div>';
  }

  function invoiceDetails(i){
    const snap=i.invoice_snapshot||{},extra=snap.extra||{},order=snap.order||{},member=snap.member||{},payment=snap.payment||{};
    const items=Array.isArray(snap.items)?snap.items:[];
    const total=Number(i.total_amount??items.reduce((n,x)=>n+Number(x.amount??Number(x.unit_price||0)*Number(x.quantity||1)),0));
    return {extra,order,member,payment,items,total,memberCode:extra.member_code||member.member_code||"—",orderCode:extra.order_code||order.display_no||order.source_id||i.source_id||"—",type:order.type_label||i.source_type||"অর্ডার"};
  }
  function renderInvoices(){
    const host=$("member-invoice-list");if(!host)return;
    host.innerHTML=cache.invoices.length?'<div class="table-wrap"><table class="qss-member-invoice-table"><thead><tr><th>ইনভয়েস নম্বর</th><th>তারিখ</th><th>অর্ডারের বিবরণ</th><th>মোট টাকা</th><th>অবস্থা</th><th>PDF Preview</th><th>Print</th></tr></thead><tbody>'+cache.invoices.map(i=>{
      const d=invoiceDetails(i);
      const st=({approved:"অনুমোদিত",pending:"যাচাইাধীন",rejected:"প্রত্যাখ্যাত"}[String(i.status||"").toLowerCase()]||i.status||"—");
      const orderText=[d.type,d.orderCode,d.items[0]?.description||d.extra.subject_name||""].filter(Boolean).join(" • ");
      return '<tr><td>'+esc(i.invoice_no||"—")+'</td><td>'+esc(date(i.created_at))+'</td><td>'+esc(orderText||"—")+'</td><td>'+money(d.total)+'</td><td>'+esc(st)+'</td><td><button type="button" class="btn btn-soft btn-small" data-preview-invoice="'+esc(i.invoice_id)+'">👁️ PDF Preview</button></td><td><button type="button" class="btn btn-primary btn-small" data-print-invoice="'+esc(i.invoice_id)+'">🖨️ Print</button></td></tr>';
    }).join("")+'</tbody></table></div>':'<div class="empty">অনুমোদিত ইনভয়েস এখনো নেই।</div>';
  }
function qssBanglaNumberWords(value) {
  const n = Math.floor(Math.abs(Number(value) || 0));
  const words = ["শূন্য","এক","দুই","তিন","চার","পাঁচ","ছয়","সাত","আট","নয়","দশ","এগারো","বারো","তেরো","চৌদ্দ","পনেরো","ষোলো","সতেরো","আঠারো","উনিশ","বিশ","একুশ","বাইশ","তেইশ","চব্বিশ","পঁচিশ","ছাব্বিশ","সাতাশ","আটাশ","ঊনত্রিশ","ত্রিশ","একত্রিশ","বত্রিশ","তেত্রিশ","চৌত্রিশ","পঁয়ত্রিশ","ছত্রিশ","সাঁইত্রিশ","আটত্রিশ","ঊনচল্লিশ","চল্লিশ","একচল্লিশ","বিয়াল্লিশ","তেতাল্লিশ","চুয়াল্লিশ","পঁয়তাল্লিশ","ছেচল্লিশ","সাতচল্লিশ","আটচল্লিশ","ঊনপঞ্চাশ","পঞ্চাশ","একান্ন","বাহান্ন","তিপ্পান্ন","চুয়ান্ন","পঞ্চান্ন","ছাপ্পান্ন","সাতান্ন","আটান্ন","ঊনষাট","ষাট","একষট্টি","বাষট্টি","তেষট্টি","চৌষট্টি","পঁয়ষট্টি","ছেষট্টি","সাতষট্টি","আটষট্টি","ঊনসত্তর","সত্তর","একাত্তর","বাহাত্তর","তিয়াত্তর","চুয়াত্তর","পঁচাত্তর","ছিয়াত্তর","সাতাত্তর","আটাত্তর","ঊনআশি","আশি","একাশি","বিরাশি","তিরাশি","চুরাশি","পঁচাশি","ছিয়াশি","সাতাশি","আটাশি","ঊননব্বই","নব্বই","একানব্বই","বিরানব্বই","তিরানব্বই","চুরানব্বই","পঁচানব্বই","ছিয়ানব্বই","সাতানব্বই","আটানব্বই","নিরানব্বই"];
  const under100 = x => words[x] || "";
  const under1000 = x => x < 100 ? under100(x) : under100(Math.floor(x / 100)) + "শ" + (x % 100 ? " " + under100(x % 100) : "");
  if (!n) return words[0];
  let rest = n, out = [];
  const units = [[10000000, "কোটি"], [100000, "লক্ষ"], [1000, "হাজার"], [100, ""]];
  for (const [size, label] of units) {
    if (rest >= size) {
      const count = Math.floor(rest / size);
      out.push(size === 100 ? under100(count) + "শ" : under100(count) + (label ? " " + label : ""));
      rest %= size;
    }
  }
  if (rest) out.push(under100(rest));
  return out.join(" ").replace(/\s+/g, " ").trim();
}
function qssMoneyInWords(amount) {
  const value = Math.max(0, Number(amount) || 0);
  const taka = Math.floor(value + 0.000001);
  const poisha = Math.round((value - taka) * 100);
  return qssBanglaNumberWords(taka) + " টাকা" + (poisha ? " " + qssBanglaNumberWords(poisha) + " পয়সা" : " মাত্র");
}
function memberInvoicePrint(inv, autoPrint = true) {
  const snap = inv.invoice_snapshot || {};
  const member = snap.member || {};
  const order = snap.order || {};
  const payment = snap.payment || {};
  const items = snap.items || [];
  const extra = snap.extra || {};
  const approval = snap.approval || {};
  const origin = location.origin;
  const en = v => String(v ?? "")
    .replace(/[০-৯]/g, d => "০১২৩৪৫৬৭৮৯".indexOf(d))
    .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const num = v => Number(v || 0).toLocaleString("en-US");
  const date = v => v ? new Date(v).toLocaleString("en-GB", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: true }) : "—";
  const approvedAt = date(inv.approved_at);
  const w = window.open("", "_blank");
  if (!w) { alert("পপ-আপ অনুমতি দিন।"); return; }
  const bnGender = v => ({ female: "ছাত্রী মাদ্রাসা", male: "ছাত্র মাদ্রাসা", both: "উভয়" }[String(v ?? "").trim().toLowerCase()] || v);
  const bnApplicant = v => ({ mumtahin: "মুমতাহিন", student: "শিক্ষার্থী", guardian: "অভিভাবক", teacher: "শিক্ষক", other: "অন্যান্য" }[String(v ?? "").trim().toLowerCase()] || v);
  const info = [
    ["নাম", member.name], ["সদস্য কোড", extra.member_code || member.member_code], ["আবেদনকারীর ধরন", bnApplicant(extra.applicant_type)],
    ["বোর্ড", extra.board], ["মাদরাসার ধরন", bnGender(extra.madrasa_gender)], ["শ্রেণি/জামাত", extra.class_name],
    ["বিষয়/কিতাব", extra.subject_name], ["মোবাইল", member.mobile], ["ইমেইল", member.email], ["শিক্ষাবর্ষ", extra.exam_year]
  ].filter(x => x[1] && x[1] !== "—");
  const boardInfo = info.find(x => x[0] === "বোর্ড");
  const pairedInfo = info.filter(x => x[0] !== "বোর্ড");
  const infoRows = [];
  for (let i = 0; i < pairedInfo.length; i += 2) {
    const a = pairedInfo[i], b = pairedInfo[i + 1];
    infoRows.push('<tr><th>' + esc(a[0]) + '</th><td>' + esc(en(a[1])) + '</td>' +
      (b ? '<th>' + esc(b[0]) + '</th><td>' + esc(en(b[1])) + '</td>' : '<th></th><td></td>') + '</tr>');
  }
  const details = info.length
    ? '<table class="invoice-info-table"><tbody>' +
      (boardInfo ? '<tr><th>বোর্ড</th><td colspan="3">' + esc(en(boardInfo[1])) + '</td></tr>' : '') +
      infoRows.join("") + '</tbody></table>'
    : '<div class="empty">সদস্যের তথ্য পাওয়া যায়নি।</div>';
  const discount = Number(extra.discount || 0);
  const itemsHtml = items.length
    ? items.map((it, n) => '<tr><td>' + num(n + 1) + '</td><td>' + esc(it.description) + '</td><td>' + num(it.quantity || 1) + '</td><td>৳' + num(it.unit_price || 0) + '</td><td>৳' + num(it.amount || 0) + '</td></tr>').join("")
    : '<tr><td colspan="5">কোনো আইটেম নেই</td></tr>';
  w.document.write('<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(en(inv.invoice_no || "")) + '</title><style>*{box-sizing:border-box}html,body{font-family:Arial,"Noto Sans Bengali",sans-serif;color:#172b25;line-height:1.4}body{position:relative;margin:28px auto;padding:0 24px;max-width:900px;font-size:14px}body:before{content:"";position:fixed;inset:0;background-image:url("' + origin + '/favicon.svg");background-repeat:no-repeat;background-position:center center;background-size:330px 330px;opacity:.075;pointer-events:none;z-index:-1}header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #17664e;padding-bottom:16px}header img{width:68px;height:68px}h1{font-size:25px;margin:0 0 7px;color:#17664e}header p{margin:0;color:#52665d}.topline{display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap;margin:18px 0}.meta{line-height:1.4;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0}.meta div{padding:1px 4px;border-bottom:1px solid #e0e8e3}.invoice-info-table{width:100%;border-collapse:collapse;margin:0 0 12px;table-layout:fixed}.invoice-info-table th,.invoice-info-table td{border:1px solid #d8e2dc;padding:5px 7px;text-align:left;vertical-align:top;overflow-wrap:anywhere}.invoice-info-table th{width:13%;background:#f3f7f4;font-weight:700}.invoice-info-table td{width:37%}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ccd8d2;padding:10px;text-align:left}th{background:#eef5f1}.totals{margin-left:auto;width:min(100%,390px)}.totals div{display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #dbe5df}.total{font-size:19px;font-weight:bold;color:#155b43}.words{padding:12px;background:#f3f8f4;border-left:4px solid #18835d;margin:12px 0;text-align:right}.approval{margin-top:28px;padding:14px;border:1px dashed #94aa9d;border-radius:8px}.approval strong{color:#17664e}.foot{margin-top:28px;text-align:center;color:#64756c;font-size:12px;border-top:1px solid #dbe5df;padding-top:12px}@media print{body{margin:0 auto;padding:0 12mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}button{display:none}}</style></head><body><header><img src="' + origin + '/favicon.svg" alt="QSS"><div><h1>QSS — অফিসিয়াল ইনভয়েস</h1><p>অর্ডার ও পেমেন্টের অনুমোদিত রসিদ</p></div></header><div class="topline"><div><strong>ইনভয়েস নম্বর: ' + esc(en(inv.invoice_no || "")) + '</strong><br><strong>ইস্যুর তারিখ: ' + date(inv.created_at) + '</strong></div><div><strong>অর্ডার নম্বর: ' + esc(en(extra.order_code || order.display_no || order.source_id || inv.source_id)) + '</strong><br><strong>অর্ডারের ধরন: ' + esc(order.type_label || inv.source_type) + '</strong></div></div><div><h3>সদস্যের তথ্য</h3>' + details + '</div><div><h3>অর্ডারের বিবরণ</h3><table><thead><tr><th>ক্রম</th><th>বিবরণ</th><th>পরিমাণ</th><th>একক মূল্য</th><th>মোট</th></tr></thead><tbody>' + itemsHtml + '</tbody></table></div><div class="totals">' + (discount ? '<div><span>ছাড়</span><b>− ৳' + num(discount) + '</b></div>' : '') + '<div class="total"><span>সর্বমোট</span><span>৳' + num(inv.total_amount || 0) + '</span></div></div><div class="words"><b>কথায়:</b> ' + qssMoneyInWords(inv.total_amount) + '</div><div><h3>পেমেন্টের তথ্য</h3><div class="meta"><div><b>মাধ্যম:</b> ' + esc(en(payment.method || "—")) + '</div><div><b>ট্রানজ্যাকশন আইডি:</b> ' + esc(en(payment.transaction_id || "—")) + '</div><div><b>পেমেন্ট অবস্থা:</b> ' + esc(en(payment.status || "—")) + '</div><div><b>প্রেরকের মোবাইল:</b> ' + esc(en(payment.sender_mobile || "—")) + '</div></div></div><div class="approval"><strong>অনুমোদন ও যাচাই</strong><br>অনুমোদনকারী: ' + esc(en(approval.approver_name || approval.approver_email || "প্রশাসনিক কর্তৃপক্ষ")) + '<br>অনুমোদনের সময়: ' + approvedAt + '<br><span>এই ইনভয়েসটি QSS কর্তৃপক্ষ কর্তৃক যাচাইকৃত ও অনুমোদিত।</span></div><div class="foot">QSS • Questions Solve Site<br>এটি একটি কম্পিউটার-জেনারেটেড ইনভয়েস; স্বাক্ষরের প্রয়োজন নেই।</div></body></html>');
  w.document.close();
  w.focus();
  if (autoPrint) setTimeout(() => w.print(), 350);
}
  function playMemberNotificationSound(){
    if(!notificationSoundEnabled)return;
    try{
      const AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if(!AudioContextClass)return;
      const ctx=new AudioContextClass(),osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.type="sine";osc.frequency.value=880;gain.gain.setValueAtTime(.0001,ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.12,ctx.currentTime+.025);
      gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.22);
      osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.24);
      osc.onended=()=>ctx.close();
    }catch(e){console.debug("Notification sound unavailable",e);}
  }
  async function refreshMemberNotifications(){
    const rows=await loadRows("qss_notifications",qs({select:"*",user_id:"eq."+userId,order:"created_at.desc"}));
    const fresh=knownNotificationIds===null?[]:rows.filter(n=>!knownNotificationIds.has(n.notification_id));
    if(knownNotificationIds===null)knownNotificationIds=new Set(rows.map(n=>n.notification_id));
    else rows.forEach(n=>knownNotificationIds.add(n.notification_id));
    if(fresh.length){
      playMemberNotificationSound();
      if("Notification" in window&&Notification.permission==="granted"){
        fresh.slice(0,3).forEach(n=>{try{const notice=new Notification(n.title||"QSS নোটিফিকেশন",{body:n.message||"",icon:"/favicon.svg",tag:n.notification_id});notice.onclick=()=>{window.focus();location.hash="#member-notifications";notice.close();};}catch(e){}});
      }
    }
    cache.notifications=rows;renderNotifications();
  }
  function renderNotifications(){
    const host=$("member-notification-list");
    const unread=cache.notifications.filter(n=>!n.is_read).length;
    const count=document.querySelector("[data-qss-header-notification-count]");
    if(count){count.textContent=String(unread);count.hidden=!unread;}
    const dropdown=document.querySelector("[data-qss-header-notification-list]");
    if(dropdown)dropdown.innerHTML=cache.notifications.slice(0,6).map(n=>'<article class="paper-order-card"><b>'+esc(n.title)+'</b><p>'+esc(n.message)+'</p><small>'+date(n.created_at)+'</small>'+(n.is_read?"":'<button type="button" class="btn btn-soft btn-small" data-read-notification="'+esc(n.notification_id)+'">পড়েছি</button>')+'</article>').join("")||'<p class="empty">কোনো নোটিফিকেশন নেই।</p>';
    if(!host)return;
    host.innerHTML=cache.notifications.length?cache.notifications.map(n=>'<article class="paper-order-card"><b>'+esc(n.title)+'</b><p>'+esc(n.message)+'</p><small>'+date(n.created_at)+' • '+(n.is_read?"পঠিত":"অপঠিত")+'</small>'+(n.is_read?"":'<button class="btn btn-soft btn-small" data-read-notification="'+esc(n.notification_id)+'">পড়েছি</button>')+'</article>').join(""):'<div class="empty">কোনো নোটিফিকেশন নেই।</div>';
  }
  function renderTickets(){
    const host=$("member-support-list");if(!host)return;
    host.innerHTML=cache.tickets.length?cache.tickets.map(t=>'<article class="paper-order-card"><b>'+esc(t.subject)+'</b><p>'+esc(t.message)+'</p><p>অবস্থা: '+esc(t.status)+'</p>'+(t.admin_reply?'<div class="notice">অ্যাডমিনের উত্তর: '+esc(t.admin_reply)+'</div>':"")+'<small>'+date(t.created_at)+'</small></article>').join(""):'<div class="empty">কোনো সহায়তা অনুরোধ নেই।</div>';
  }
  function favoriteTitle(f){
    const type=f.resource_type,id=f.resource_id;
    const rows=type==="past_paper"?cache.pastPapers:type==="volume"?cache.volumes:type==="library"?cache.library:type==="answer"?cache.listings:[];
    const x=rows.find(r=>String(r.paper_id||r.volume_id||r.resource_id||r.listing_id)===String(id));
    return x?.title||x?.subject_name||x?.book_name||x?.title||"সংরক্ষিত রিসোর্স";
  }
  function renderFavorites(){
    const host=$("member-favorites-list");if(!host)return;
    host.innerHTML=cache.favorites.length?cache.favorites.map(f=>'<article class="paper-order-card"><b>'+esc(favoriteTitle(f))+'</b><p>'+esc(f.resource_type)+'</p><button class="btn btn-soft btn-small" data-remove-favorite="'+esc(f.favorite_id)+'">সরিয়ে দিন</button></article>').join(""):'<div class="empty">আপনি এখনো কিছু সংরক্ষণ করেননি।</div>';
  }
  function renderDownloads(){
    const host=$("member-download-history");if(!host)return;
    host.innerHTML=cache.downloads.length?cache.downloads.map(d=>'<article class="paper-order-card"><b>'+esc(d.resource_label||d.resource_type)+'</b><p>'+esc(d.resource_type)+' • '+date(d.created_at)+'</p></article>').join(""):'<div class="empty">কোনো ডাউনলোড ইতিহাস নেই।</div>';
  }
  function renderPracticeHistory(){
    const host=$("practice-history");if(!host)return;
    host.innerHTML=cache.practiceHistory.length?cache.practiceHistory.map(x=>'<article class="paper-order-card"><b>'+esc(x.subject)+'</b><p>'+x.correct_answers+'/'+x.total_questions+' সঠিক • '+Number(x.score).toLocaleString("bn-BD")+'%</p><small>'+date(x.created_at)+'</small></article>').join(""):'<div class="empty">এখনো কোনো অনুশীলন সম্পন্ন করেননি।</div>';
    const subjects=[...new Set(cache.practiceHistory.map(x=>x.subject).concat(cache.subjects.map(x=>x.subject_name)).filter(Boolean))].map(x=>({name:x}));
    opts($("practice-subject"),subjects,"name","name","বিষয় নির্বাচন করুন");
  }
  function renderPaymentInstructions(){
    const method=$("paper-method")?.value||"";
    const info=$("paper-payment-info");
    if(info)info.textContent=method?(cache.settings["payment_"+method.toLowerCase()]||"পেমেন্টের তথ্য অ্যাডমিনের কাছ থেকে সংগ্রহ করুন।"):"পেমেন্ট মাধ্যম নির্বাচন করলে পরিশোধের নির্দেশনা দেখানো হবে।";
  }
  function updatePaperPrice(){
    const s=cache.subjects.find(x=>x.subject_id===$("paper-subject")?.value);
    if($("paper-price"))$("paper-price").value=s?money(s.price):"বিষয় নির্বাচন করুন";
  }

  async function edgePast(action, fields={}){
    const session=window.getMemberSession?.();
    const fd=new FormData();fd.set("action",action);
    Object.entries(fields).forEach(([k,v])=>fd.set(k,String(v)));
    const response=await fetch(window.SUPABASE_URL+"/functions/v1/qss-past-papers",{method:"POST",headers:{apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token},body:fd});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||"অনুরোধ সম্পন্ন হয়নি");
    return data;
  }
  async function logDownload(type,id,label){
    try{await api("rpc/qss_log_download","POST","",{p_resource_type:type,p_resource_id:String(id),p_resource_label:label},false);}
    catch(e){console.warn("download log",e);}
  }
  async function signedAnswerFile(path){
    const session=window.getMemberSession?.();
    const res=await fetch(window.SUPABASE_URL+"/storage/v1/object/sign/answer-submissions/"+path.split("/").map(encodeURIComponent).join("/") ,{
      method:"POST",headers:{apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:300})
    });
    const data=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(data.message||"ফাইল খোলা যায়নি");
    return data.signedURL||data.signedUrl;
  }
  async function openAnswer(submissionId){
    let s=cache.submissions.find(x=>x.submission_id===submissionId);
    const access=(cache.purchasesAccess||[]).find(x=>x.submission_id===submissionId);
    if(!s&&!access)throw new Error("ক্রয় অনুমোদিত হয়নি।");
    if(!s&&access){const rows=await loadRows("answer_submissions",qs({select:"*",submission_id:"eq."+submissionId}));s=rows[0]||null;}
    if(s?.submission_mode==="typed"){
      const items=await loadRows("answer_submission_items",qs({select:"*",submission_id:"eq."+submissionId,order:"sort_order.asc"}));
      const w=window.open("","_blank");if(!w)throw new Error("পপ-আপ অনুমতি দিন।");
      w.document.write("<!doctype html><html lang='bn'><meta charset='utf-8'><title>QSS উত্তরপত্র</title><body style='font-family:serif;padding:24px'>"+items.map(x=>"<h3>"+esc(x.question_number||"প্রশ্ন")+" "+esc(x.question||"")+"</h3><p style='white-space:pre-wrap'>"+esc(x.answer)+"</p>").join("")+"</body></html>");w.document.close();await logDownload("answer",submissionId,s.subject_name||"উত্তরপত্র");return;
    }
    const path=s?.pdf_path;
    if(!path)throw new Error("PDF ফাইলের ঠিকানা পাওয়া যায়নি।");
    const url=await signedAnswerFile(path);window.open(url,"_blank","noopener");
    await logDownload("answer",submissionId,s.subject_name||"উত্তরপত্র");
  }

  function updateAnswerMode(){
    const yearReady=!!$("ans-year")?.value;
    const board=$("ans-board"),gender=$("ans-gender");
    if(board)board.disabled=!yearReady;
    if(gender)gender.disabled=!yearReady||!board?.value;
    const ready=yearReady&&!!board?.value&&!!gender?.value&&!!$("ans-class")?.value&&!!$("ans-subject")?.value&&!!$("ans-type")?.value;
    document.querySelectorAll("#ans-items .answer-item").forEach(configureAnswerItemOptions);
    const mode=$("ans-mode");if(mode)mode.disabled=!ready;
    if(!ready){$("ans-mode-hint").textContent="সন, বোর্ড, ধরন, জামাত, বিষয় ও ভাষা নির্বাচন করুন।";return;}
    $("ans-mode-hint").textContent="PDF/মূল ফাইল আপলোড অথবা অনলাইনে উত্তর লিখুন।";
    checkAnswerMatch().catch(e=>status("ans-match-status",e.message,true));
  }
  async function checkAnswerMatch(){
    const r=await api("rpc/check_answer_submission_match","POST","",{p_exam_year:$("ans-year").value,p_subject_name:$("ans-subject").selectedOptions[0]?.textContent||"",p_juz:null},false);
    if(r?.full_uploaded)status("ans-match-status","এই সন ও কিতাবের পূর্ণাঙ্গ ফাইল আগে জমা হয়েছে। পুনরায় জমা দেওয়ার আগে যাচাই করুন।",true);
    else status("ans-match-status","তথ্য যাচাই সম্পন্ন। জমা দেওয়া যাবে।");
  }
  function toggleAnswerMode(){
    const mode=$("ans-mode")?.value,files=mode==="files",typed=mode==="typed";
    $("ans-file-fields")?.classList.toggle("hidden",!files);
    $("ans-typed-fields")?.classList.toggle("hidden",!typed);
    ["ans-pdf","ans-source"].forEach(id=>{const el=$(id);if(el){el.disabled=!files;el.required=files;}});
    if(typed&&!$("ans-items").children.length)addAnswerItem();
  }
  const answerQuestionLabels={
    arabic:["الجواب عن السؤال الأول:","الجواب عن السؤال الثاني:","الجواب عن السؤال الثالث:","الجواب عن السؤال الرابع:","الجواب عن السؤال الخامس:"],
    bengali:Array.from({length:14},(_,i)=>String(i+1).replace(/[0-9]/g,d=>"০১২৩৪৫৬৭৮৯"[Number(d)])+"নং প্রশ্নের উত্তর"),
    both:Array.from({length:14},(_,i)=>String(i+1).replace(/[0-9]/g,d=>"০১২৩৪৫৬৭৮৯"[Number(d)])+"নং প্রশ্নের উত্তর")
  };
  const answerJuzLabels={
    arabic:["(الف)","(ب)","(ج)","(د)","(هـ)","(و)","(ز)","(ح)","(ط)","(ي)","(ك)","(ل)","(م)","(ن)","(س)"],
    bengali:["(ক)","(খ)","(গ)","(ঘ)","(ঙ)","(চ)","(ছ)","(জ)","(ঝ)","(ঞ)","(ট)","(ঠ)","(ড)","(ঢ)","(ণ)"],
    both:["(ক)","(খ)","(গ)","(ঘ)","(ঙ)","(চ)","(ছ)","(জ)","(ঝ)","(ঞ)","(ট)","(ঠ)","(ড)","(ঢ)","(ণ)"]
  };
  function fillAnswerSelect(select,labels,selected,placeholder){
    if(!select)return;
    select.innerHTML='<option value="">'+esc(placeholder)+'</option>'+labels.map(label=>'<option value="'+esc(label)+'">'+esc(label)+'</option>').join("");
    if(selected&&!labels.includes(String(selected))){
      const opt=document.createElement("option");opt.value=String(selected);opt.textContent=String(selected);select.appendChild(opt);
    }
    select.value=selected||"";
  }
  function setAnswerQuestionVisibility(box){
    const juz=box.querySelector(".ai-juz"),wrap=box.querySelector(".ai-question-wrap"),question=box.querySelector(".ai-question");
    if(!juz||!wrap||!question)return;
    const visible=!!juz.value;
    wrap.hidden=!visible;
    question.disabled=!visible;
    question.required=visible;
    if(!visible)question.value="";
  }
  function configureAnswerItemOptions(box){
    const type=$("ans-type")?.value||"bengali";
    const number=box.querySelector(".ai-number"),juz=box.querySelector(".ai-juz");
    const oldNumber=number.value,oldJuz=juz.value;
    fillAnswerSelect(number,answerQuestionLabels[type]||answerQuestionLabels.bengali,oldNumber,"প্রশ্ন নম্বর নির্বাচন করুন");
    fillAnswerSelect(juz,answerJuzLabels[type]||answerJuzLabels.bengali,oldJuz,"জুয / অংশ নির্বাচন করুন");
    setAnswerQuestionVisibility(box);
  }
  function addAnswerItem(item={}){
    const host=$("ans-items");if(!host)return;
    const box=document.createElement("div");box.className="paper-order-box answer-item";
    box.innerHTML='<div class="form-row"><div class="field"><label>প্রশ্ন নম্বর</label><select class="ai-number"></select></div><div class="field"><label>জুয / অংশ *</label><select class="ai-juz" required></select></div></div><div class="field ai-question-wrap" hidden><label>নির্বাচিত জুযের প্রশ্ন লিখুন *</label><textarea class="ai-question" rows="3" maxlength="5000" required placeholder="নির্বাচিত জুযের প্রশ্ন এখানে লিখুন">'+esc(item.question||"")+'</textarea></div><div class="field"><label>উত্তর *</label><textarea class="ai-answer" rows="5" required>'+esc(item.answer||"")+'</textarea></div><div class="field"><label>রেফারেন্স পৃষ্ঠা</label><input class="ai-reference" maxlength="40" value="'+esc(item.reference_page||"")+'"></div><button type="button" class="btn btn-soft btn-small ai-remove">এই প্রশ্ন মুছুন</button>';
    host.appendChild(box);configureAnswerItemOptions(box);
    const juzSelect=box.querySelector(".ai-juz");
    setAnswerQuestionVisibility(box);
    juzSelect.addEventListener("change",()=>{setAnswerQuestionVisibility(box);renderAnswerPreview();});
    box.querySelector(".ai-remove").addEventListener("click",()=>{box.remove();renderAnswerPreview();});
    box.querySelectorAll("textarea,input,select").forEach(el=>el.addEventListener("input",renderAnswerPreview));
    box.querySelectorAll("select").forEach(el=>el.addEventListener("change",renderAnswerPreview));
    renderAnswerPreview();
  }
  function renderAnswerPreview(){
    const items=[...document.querySelectorAll("#ans-items .answer-item")];
    $("ans-live-preview-page").innerHTML=items.length?items.map((x,i)=>'<article style="margin-bottom:18px"><b>'+esc(x.querySelector(".ai-number").value||("প্রশ্ন "+(i+1)))+'</b><p>'+esc(x.querySelector(".ai-question").value)+'</p><div style="white-space:pre-wrap">'+esc(x.querySelector(".ai-answer").value)+'</div></article>').join(""):'<div class="empty">প্রশ্ন নম্বর নির্বাচন করে উত্তর লিখলে প্রিভিউ দেখা যাবে।';
  }
  async function uploadAnswerFile(file,path){
    const session=window.getMemberSession?.();
    const res=await fetch(window.SUPABASE_URL+"/storage/v1/object/answer-submissions/"+path.split("/").map(encodeURIComponent).join("/"),{
      method:"POST",headers:{apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":file.type||"application/octet-stream","x-upsert":"false"},body:file
    });
    const data=await res.json().catch(()=>({}));
    if(!res.ok)throw new Error(data.message||data.error||"ফাইল আপলোড ব্যর্থ");
  }
  function answerPayload(mode,statusValue,paths={}){
    return {user_id:userId,exam_year:$("ans-year").value,board_name:$("ans-board").value,madrasa_gender:$("ans-gender").value,class_name:$("ans-class").value,subject_name:$("ans-subject").selectedOptions[0]?.textContent||"",answer_type:$("ans-type").value,coverage_type:$("ans-coverage").value,submission_mode:mode,pdf_path:paths.pdf||null,source_path:paths.source||null,status:statusValue};
  }
  function collectTyped(){
    const rows=[...document.querySelectorAll("#ans-items .answer-item")];
    return rows.map((x,i)=>({
      question_number:x.querySelector(".ai-number").value.trim()||String(i+1),
      question_juz:x.querySelector(".ai-juz").value.trim()||null,
      question:x.querySelector(".ai-question").value.trim(),
      answer:x.querySelector(".ai-answer").value.trim(),
      reference_page:x.querySelector(".ai-reference").value.trim()||null,
      sort_order:i
    }));
  }
  let localAnswerAutosaveTimer=null;
  function localAnswerDraftKey(){return userId?"qss_answer_autosave_"+userId:"";}
  function saveLocalAnswerDraft(){
    if(!userId||$("ans-mode")?.value!=="typed")return;
    const items=collectTyped();
    if(!items.some(x=>x.question||x.answer||x.question_juz))return;
    const fields={};
    ["ans-year","ans-board","ans-gender","ans-class","ans-subject","ans-type","ans-coverage"].forEach(id=>fields[id]=$(id)?.value||"");
    const draft={version:1,saved_at:new Date().toISOString(),fields,items};
    try{localStorage.setItem(localAnswerDraftKey(),JSON.stringify(draft));status("ans-status","স্বয়ংক্রিয় খসড়া এই ডিভাইসে সংরক্ষিত হচ্ছে।");}catch(e){console.warn("QSS local draft unavailable",e);}
  }
  function scheduleLocalAnswerDraft(){
    clearTimeout(localAnswerAutosaveTimer);
    localAnswerAutosaveTimer=setTimeout(saveLocalAnswerDraft,700);
  }
  function syncLocalAnswerDraft(){
    const form=$("answer-submission-form");
    if(!navigator.onLine||$("ans-mode")?.value!=="typed"||!form||!form.checkValidity())return;
    saveAnswer(false).catch(err=>status("ans-status","অনলাইন সিঙ্ক হয়নি; এই ডিভাইসে খসড়া রাখা হয়েছে। "+err.message,true));
  }
  function restoreLocalAnswerDraft(draft){
    if(!draft||draft.version!==1||!draft.fields||!Array.isArray(draft.items))return false;
    const f=draft.fields;
    ["ans-year","ans-board","ans-gender"].forEach(id=>{if($(id))$(id).value=f[id]||"";});
    refreshClasses("ans-board");
    if($("ans-class"))$("ans-class").value=f["ans-class"]||"";
    refreshSubjects("ans-board");
    if($("ans-subject"))$("ans-subject").value=f["ans-subject"]||"";
    ["ans-type","ans-coverage"].forEach(id=>{if($(id))$(id).value=f[id]||"";});
    if($("ans-mode"))$("ans-mode").value="typed";
    updateAnswerMode();toggleAnswerMode();
    $("ans-items").innerHTML="";
    draft.items.forEach(item=>{
      addAnswerItem(item);
      const box=$("ans-items").lastElementChild;
      if(!box)return;
      box.querySelector(".ai-number").value=item.question_number||"";
      box.querySelector(".ai-juz").value=item.question_juz||"";
      setAnswerQuestionVisibility(box);
      box.querySelector(".ai-question").value=item.question||"";
      box.querySelector(".ai-answer").value=item.answer||"";
      box.querySelector(".ai-reference").value=item.reference_page||"";
    });
    renderAnswerPreview();
    status("ans-status","এই ডিভাইসে সংরক্ষিত খসড়া পুনরুদ্ধার করা হয়েছে। জমা দেওয়ার আগে তথ্য যাচাই করুন।");
    if(navigator.onLine)setTimeout(syncLocalAnswerDraft,1200);
    return true;
  }
  async function saveAnswer(finalSubmit){
    if(!requireApproved())return;
    const form=$("answer-submission-form"),mode=$("ans-mode").value;
    if(!form.reportValidity())return;
    if(!mode)throw new Error("জমার পদ্ধতি নির্বাচন করুন।");
    const items=mode==="typed"?collectTyped():[];
    if(mode==="typed"&&!items.length)throw new Error("কমপক্ষে একটি প্রশ্ন ও উত্তর লিখুন।");
    if(mode==="typed"&&items.some(x=>!x.question))throw new Error("প্রতিটি প্রশ্নের জন্য প্রশ্নের বিবরণ লিখতে হবে।");
    if(mode==="typed"&&items.some(x=>!x.answer))throw new Error("প্রতিটি প্রশ্নের উত্তর লিখতে হবে।");
    const pdf=$("ans-pdf").files[0],source=$("ans-source").files[0];
    if(mode==="files"&&(!pdf||!source)&&!currentDraft)throw new Error("PDF ও মূল ফাইল দুটিই নির্বাচন করুন।");
    if(mode==="files"&&((pdf&&pdf.type!=="application/pdf")|| (source&&!/\.(doc|docx|odt|zip)$/i.test(source.name))))throw new Error("অনুমোদিত ফাইল ফরম্যাট নির্বাচন করুন।");
    clearTimeout(localAnswerAutosaveTimer);
    status("ans-status",finalSubmit?"জমা দেওয়া হচ্ছে…":"খসড়া সংরক্ষণ হচ্ছে…");
    const id=currentDraft?.submission_id||crypto.randomUUID();
    let paths={pdf:currentDraft?.pdf_path||null,source:currentDraft?.source_path||null};
    if(mode==="files"){
      if(pdf){paths.pdf=userId+"/"+id+"/answer.pdf";await uploadAnswerFile(pdf,paths.pdf);}
      if(source){paths.source=userId+"/"+id+"/source"+(source.name.match(/\.[a-z0-9]+$/i)?.[0]||".bin");await uploadAnswerFile(source,paths.source);}
      if(!paths.pdf||!paths.source)throw new Error("PDF ও মূল ফাইল দুটিই আবশ্যক।");
    }else paths={pdf:null,source:null};
    const payload=answerPayload(mode,"draft",paths);
    let row;
    if(currentDraft)await api("answer_submission_items","DELETE",qs({submission_id:"eq."+id}),null,false).catch(()=>{});
    if(currentDraft){
      const updated=await api("answer_submissions","PATCH",qs({submission_id:"eq."+id}),payload,false);row=updated?.[0];
    }else{
      const created=await api("answer_submissions","POST","",Object.assign({submission_id:id},payload),false);row=created?.[0];
    }
    if(mode==="typed")await api("answer_submission_items","POST","",items.map(x=>Object.assign({submission_id:id},x)),false);
    if(finalSubmit){
      await api("answer_submissions","PATCH",qs({submission_id:"eq."+id}),{status:"pending"},false);
      currentDraft=null;status("ans-status","উত্তরপত্র জমা হয়েছে। অ্যাডমিন যাচাইয়ের পর অবস্থা আপডেট হবে।");form.reset();$("ans-items").innerHTML="";toggleAnswerMode();
    }else{currentDraft=row||Object.assign({submission_id:id},payload);status("ans-status","খসড়া সংরক্ষিত হয়েছে। পরে এখান থেকেই চালিয়ে যেতে পারবেন।");}
    try{localStorage.removeItem(localAnswerDraftKey());}catch(_){}
    await loadMemberData();
  }
  async function resumeDraft(id){
    const d=cache.submissions.find(x=>x.submission_id===id);if(!d)return;
    currentDraft=d;
    ["ans-year","ans-board","ans-gender","ans-class","ans-subject","ans-type","ans-coverage"].forEach((id)=>{const el=$(id);if(el)el.value=({ "ans-year":d.exam_year,"ans-board":d.board_name,"ans-gender":d.madrasa_gender,"ans-class":d.class_name,"ans-subject":cache.subjects.find(s=>s.subject_name===d.subject_name)?.subject_id,"ans-type":d.answer_type,"ans-coverage":d.coverage_type})[id]||"";});
    $("ans-mode").value=d.submission_mode;updateAnswerMode();toggleAnswerMode();
    if(d.submission_mode==="typed"){
      const items=await loadRows("answer_submission_items",qs({select:"*",submission_id:"eq."+id,order:"sort_order.asc"}));
      $("ans-items").innerHTML="";items.forEach(addAnswerItem);
    }
    location.hash="#answer-submission-area";document.getElementById("answer-submission-area").scrollIntoView({behavior:"smooth"});
    status("ans-status","আপনার সংরক্ষিত খসড়া চালু হয়েছে।");
  }

  async function submitDemand(e){
    e.preventDefault();if(!requireApproved())return;
    const data={user_id:userId,exam_year:$("demand-year").value.trim(),board_name:$("demand-board").value,madrasa_gender:$("demand-gender").value,class_name:$("demand-class").value,subject_name:$("demand-subject").selectedOptions[0]?.textContent||"",juz:$("demand-juz").value.trim()||null,details:$("demand-details").value.trim()||null,status:"submitted"};
    status("demand-form-status","জমা হচ্ছে…");
    await api("qss_member_demands","POST","",data,false);e.target.reset();status("demand-form-status","চাহিদা জমা হয়েছে।");await loadMemberData();
  }
  async function submitPaperOrder(e){
    e.preventDefault();if(!requireApproved())return;
    const subject=cache.subjects.find(x=>x.subject_id===$("paper-subject").value);
    if(!subject)throw new Error("বিষয় নির্বাচন করুন।");
    const memberCode=$("paper-member-code").value.trim()||(cache.profile?.member_code||cache.profile?.code||"");
    const trx=$("paper-transaction-id").value.trim();
    if(!memberCode&&!trx)throw new Error("সদস্য কোড অথবা ট্রানজেকশন আইডি দিন।");
    const payload={user_id:userId,applicant_type:$("paper-applicant-type").value,madrasa_gender:$("paper-gender").value,board:$("paper-board").value,class_name:$("paper-class").value,subject_id:subject.subject_id,subject_name:subject.subject_name,amount:Number(subject.price||0),payment_method:$("paper-method").value,member_code:memberCode||null,transaction_id:trx||null,status:"pending"};
    status("paper-order-status","অর্ডার জমা হচ্ছে…");
    await api("question_paper_orders","POST","",payload,false);e.target.reset();updatePaperPrice();renderPaymentInstructions();status("paper-order-status","অর্ডার জমা হয়েছে। অনুমোদনের পর PDF পাবেন।");await loadMemberData();
  }
  async function submitQuestion(e){
    e.preventDefault();if(!requireApproved())return;
    const question=$("member-question-text").value.trim();if(!question)return;
    status("member-question-status","জমা হচ্ছে…");
    await api("questions","POST","",{user_id:userId,question,status:"pending",answer:null},false);
    $("member-question-text").value="";status("member-question-status","প্রশ্ন জমা হয়েছে। উত্তর প্রকাশ হলে এখানে দেখা যাবে।");await loadMemberData();
  }
  async function submitSupport(e){
    e.preventDefault();
    status("support-status","অনুরোধ পাঠানো হচ্ছে…");
    await api("qss_support_tickets","POST","",{user_id:userId,subject:$("support-subject").value.trim(),message:$("support-message").value.trim(),status:"open",priority:"normal"},false);
    e.target.reset();status("support-status","সহায়তা অনুরোধ পাঠানো হয়েছে।");await loadMemberData();
  }

  function openPurchaseModal(listing){
    selectedListing=listing;
    $("answer-purchase-form")?.reset();
    const s=cache.listingAnswers.find(x=>x.submission_id===listing.submission_id);
    $("answer-purchase-listing").value=listing.listing_id;
    $("answer-purchase-title").textContent="উত্তরপত্র ক্রয়";
    $("answer-purchase-message").textContent=(s?.subject_name||"এই উত্তরপত্র")+" — এটি দেখতে মূল্য পরিশোধ করতে হবে।";
    $("answer-purchase-price").textContent=money(listing.price);
    $("answer-purchase-instructions").textContent=cache.settings["payment_"+String($("answer-purchase-method").value||"bkash").toLowerCase()]||"পেমেন্ট মাধ্যম নির্বাচন করে নির্দেশনা দেখুন।";
    $("answer-purchase-modal").classList.add("open");
  }
  function closePurchaseModal(){$("answer-purchase-modal")?.classList.remove("open");selectedListing=null;}
  async function submitPurchase(e){
    e.preventDefault();if(!requireApproved()||!selectedListing)return;
    const payload={listing_id:selectedListing.listing_id,buyer_id:userId,amount:Number(selectedListing.price),payment_method:$("answer-purchase-method").value,transaction_id:$("answer-purchase-transaction").value.trim(),sender_mobile:$("answer-purchase-sender").value.trim()||null,status:"pending"};
    status("answer-purchase-status","পেমেন্ট তথ্য জমা হচ্ছে…");
    await api("answer_purchase_requests","POST","",payload,false);
    status("answer-purchase-status","পেমেন্ট তথ্য জমা হয়েছে। অ্যাডমিন অনুমোদনের পর PDF খুলতে পারবেন।");
    await loadMemberData();setTimeout(closePurchaseModal,1200);
  }
  async function purchaseCatalog(type,id){
    if(!requireApproved())return;
    const isVolume=type==="volume",table=isVolume?"qss_paper_volumes":"qss_past_papers",key=isVolume?"volume_id":"paper_id";
    const item=(isVolume?cache.volumes:cache.pastPapers).find(x=>x[key]===id);
    if(!item)return;
    const method=prompt("পেমেন্ট মাধ্যম লিখুন: bKash / Nagad / Rocket / CellFin / Bank");if(!method)return;
    const valid=["bKash","Nagad","Rocket","CellFin","Bank"].find(x=>x.toLowerCase()===method.trim().toLowerCase());
    if(!valid)throw new Error("সঠিক পেমেন্ট মাধ্যম নির্বাচন করুন।");
    alert(cache.settings["payment_"+valid.toLowerCase()]||"পেমেন্টের নির্দেশনা অ্যাডমিনের কাছ থেকে সংগ্রহ করুন।");
    const trx=prompt("পেমেন্টের ট্রানজেকশন আইডি লিখুন:");if(!trx?.trim())return;
    const purchaseTable=isVolume?"qss_volume_purchases":"qss_paper_purchases";
    const fk=isVolume?"volume_id":"paper_id";
    const existing=await loadRows(purchaseTable,qs({select:"purchase_id,status",user_id:"eq."+userId,[fk]:"eq."+id}));
    if(existing.some(x=>x.status==="pending"))throw new Error("এই রিসোর্সের পেমেন্ট ইতোমধ্যে যাচাইাধীন।");
    if(existing.some(x=>x.status==="approved"))throw new Error("এই রিসোর্সের ক্রয় ইতোমধ্যে অনুমোদিত।");
    await edgePast(isVolume?"volume-purchase-request":"purchase-request",{[isVolume?"volume_id":"paper_id"]:id,payment_method:valid,transaction_id:trx.trim()});
    alert("ক্রয়ের অনুরোধ জমা হয়েছে। অ্যাডমিন অনুমোদনের পর ব্যবহার করতে পারবেন।");await loadMemberData();
  }
  async function openPastPaper(id){
    const result=await edgePast("signed-url",{paper_id:id});
    window.open(result.url,"_blank","noopener");
    const p=cache.pastPapers.find(x=>x.paper_id===id);await logDownload("book",id,p?.title||p?.subject_name||"প্রশ্নপত্র");
  }
  async function openVolume(id){
    const result=await edgePast("volume-files",{volume_id:id});
    if(!result.files?.length)throw new Error("এই ভলিউমে এখনো কোনো ফাইল সংযুক্ত নেই।");
    const html=result.files.map(f=>f.type==="typed"?"<article><h3>"+esc(f.title)+"</h3>"+(f.answers||[]).map(a=>"<h4>"+esc(a.question_number||"")+"</h4><p style='white-space:pre-wrap'>"+esc(a.answer)+"</p>").join("")+"</article>":"<p><a href='"+esc(f.url)+"' target='_blank' rel='noopener'>"+esc(f.title)+" — PDF খুলুন</a></p>").join("");
    const w=window.open("","_blank");if(!w)throw new Error("পপ-আপ অনুমতি দিন।");
    w.document.write("<!doctype html><html lang='bn'><meta charset='utf-8'><title>QSS ভলিউম</title><body style='font-family:serif;padding:24px'>"+html+"</body></html>");w.document.close();
    const vol=cache.volumes.find(x=>x.volume_id===id);await logDownload(vol?.volume_type==="answer"?"answer":"book",id,vol?.title||"ভলিউম");
  }
  async function openQuestionOrder(id){
    const order=cache.orders.find(x=>x.order_id===id);if(!order?.file_path)throw new Error("PDF পাওয়া যায়নি।");
    const session=window.getMemberSession?.();
    const res=await fetch(window.SUPABASE_URL+"/storage/v1/object/sign/question-papers/"+order.file_path.split("/").map(encodeURIComponent).join("/"),{method:"POST",headers:{apikey:window.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({expiresIn:300})});
    const data=await res.json();if(!res.ok)throw new Error(data.message||"PDF খোলা যায়নি");
    window.open(data.signedURL||data.signedUrl,"_blank","noopener");await logDownload("book",id,order.subject_name);
  }
  async function openOwnAnswer(id){
    const row=cache.submissions.find(x=>x.submission_id===id);if(row?.submission_mode==="typed"){await openAnswer(id);return;}
    const url=await signedAnswerFile(row.pdf_path);window.open(url,"_blank","noopener");await logDownload("answer",id,row.subject_name);
  }
  async function favorite(type,id){
    const old=cache.favorites.find(x=>x.resource_type===type&&x.resource_id===String(id));
    if(old){await api("qss_favorites","DELETE",qs({favorite_id:"eq."+old.favorite_id}),null,false);}
    else{await api("qss_favorites","POST","",{user_id:userId,resource_type:type,resource_id:String(id)},false);}
    await loadMemberData();
  }
  async function startPractice(){
    if(!requireApproved())return;
    const subject=$("practice-subject").value;if(!subject)throw new Error("বিষয় নির্বাচন করুন।");
    const result=await api("rpc/qss_get_practice_questions","POST","",{p_subject:subject,p_limit:10},false);
    practiceQuestions=Array.isArray(result)?result:[];
    if(!practiceQuestions.length){empty($("practice-quiz"),"এই বিষয়ে এখনো অনুশীলনী প্রশ্ন যোগ করা হয়নি।");$("practice-submit").hidden=true;return;}
    $("practice-quiz").innerHTML=practiceQuestions.map((q,i)=>'<article class="paper-order-card"><b>'+ (i+1)+'. '+esc(q.question_text)+'</b><div>'+ (Array.isArray(q.options)?q.options:[]).map((v,n)=>'<label style="display:block;margin:8px 0"><input type="radio" name="practice-'+i+'" value="'+n+'"> '+esc(v)+'</label>').join("")+'</div></article>').join("");
    $("practice-submit").hidden=false;$("practice-result").textContent="";
  }
  async function submitPractice(){
    const answers=practiceQuestions.map((q,i)=>({question_id:q.question_id,selected_option:Number(document.querySelector('input[name="practice-'+i+'"]:checked')?.value)}));
    if(answers.some(x=>!Number.isInteger(x.selected_option)||x.selected_option<0||x.selected_option>3))throw new Error("সব প্রশ্নের উত্তর নির্বাচন করুন।");
    const result=await api("rpc/qss_submit_practice_attempt","POST","",{p_subject:$("practice-subject").value,p_answers:answers},false);
    practiceResult=result;
    $("practice-result").textContent="ফলাফল: "+result.correct+"/"+result.total+" সঠিক • "+Number(result.score).toLocaleString("bn-BD")+"%";
    $("practice-quiz").innerHTML=practiceQuestions.map((q,i)=>{
      const r=result.results?.find(x=>x.question_id===q.question_id);
      return '<article class="paper-order-card"><b>'+esc(q.question_text)+'</b><p>আপনার উত্তর: '+esc(q.options?.[r?.selected_option]||"")+' • সঠিক উত্তর: '+esc(q.options?.[r?.correct_option]||"")+'</p>'+(r?.explanation?'<p>'+esc(r.explanation)+'</p>':"")+'</article>';
    }).join("");
    $("practice-submit").hidden=true;await loadMemberData();
  }

  document.addEventListener("click",async e=>{
    const b=e.target.closest("button");if(!b)return;
    try{
      if(b.dataset.pastBuy)await purchaseCatalog("paper",b.dataset.pastBuy);
      else if(b.dataset.pastDownload)await openPastPaper(b.dataset.pastDownload);
      else if(b.dataset.volumeBuy)await purchaseCatalog("volume",b.dataset.volumeBuy);
      else if(b.dataset.volumeOpen)await openVolume(b.dataset.volumeOpen);
      else if(b.dataset.answerBuy||b.dataset.demandBuy){const id=b.dataset.answerBuy||b.dataset.demandBuy;const l=cache.listings.find(x=>x.listing_id===id);if(l)openPurchaseModal(l);}
      else if(b.dataset.answerOpen)await openAnswer(b.dataset.answerOpen);
      else if(b.dataset.ownAnswer)await openOwnAnswer(b.dataset.ownAnswer);
      else if(b.dataset.resumeDraft)await resumeDraft(b.dataset.resumeDraft);
      else if(b.dataset.readNotification){await api("qss_notifications","PATCH",qs({notification_id:"eq."+b.dataset.readNotification}),{is_read:true,read_at:new Date().toISOString()},false);await loadMemberData();}
      else if(b.dataset.removeFavorite){await api("qss_favorites","DELETE",qs({favorite_id:"eq."+b.dataset.removeFavorite}),null,false);await loadMemberData();}
      else if(b.dataset.favoriteType)await favorite(b.dataset.favoriteType,b.dataset.favoriteId);
      else if(b.dataset.questionOrder)await openQuestionOrder(b.dataset.questionOrder);
      else if(b.dataset.previewInvoice){const invoice=cache.invoices.find(x=>x.invoice_id===b.dataset.previewInvoice);if(invoice)memberInvoicePrint(invoice,false);}
      else if(b.dataset.printInvoice){const invoice=cache.invoices.find(x=>x.invoice_id===b.dataset.printInvoice);if(invoice)memberInvoicePrint(invoice,true);}
    }catch(err){alert(err.message||"অনুরোধ সম্পন্ন হয়নি");}
  });
  $("member-earnings-invoice-preview")?.addEventListener("click",()=>memberEarningsInvoice(false));
  $("member-earnings-invoice-print")?.addEventListener("click",()=>memberEarningsInvoice(true));
  $("member-avatar-file")?.addEventListener("change",async e=>{
    const input=e.target,file=input.files?.[0];if(!file)return;
    status("member-avatar-status","ছবি আপলোড হচ্ছে…");
    try{await uploadMemberAvatar(file);}catch(err){status("member-avatar-status",err.message,true);alert(err.message);}
    finally{input.value="";}
  });
  $("answer-listing-form")?.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!requireApproved())return;
    const form=e.currentTarget,button=form.querySelector('button[type="submit"]');
    const submissionId=$("listing-submission")?.value,price=Number($("listing-price")?.value);
    if(!submissionId||!Number.isFinite(price)||price<=0){status("listing-status","অনুমোদিত উত্তরপত্র ও সঠিক মূল্য নির্বাচন করুন।",true);return;}
    const submission=cache.submissions.find(x=>x.submission_id===submissionId&&x.status==="approved");
    if(!submission){status("listing-status","শুধু আপনার অনুমোদিত উত্তরপত্র বিক্রির জন্য জমা দিতে পারবেন।",true);return;}
    if(cache.listings.some(x=>x.submission_id===submissionId&&x.seller_id===userId&&["pending","approved"].includes(String(x.status).toLowerCase()))){status("listing-status","এই উত্তরপত্রের বিক্রির আবেদন আগে থেকেই রয়েছে।",true);return;}
    if(button)button.disabled=true;
    status("listing-status","বিক্রির আবেদন জমা হচ্ছে…");
    try{
      await api("answer_marketplace_listings","POST","",{submission_id:submissionId,seller_id:userId,price,status:"pending"},false);
      form.reset();status("listing-status","বিক্রির আবেদন জমা হয়েছে। অ্যাডমিন অনুমোদনের পর মার্কেটপ্লেসে দেখা যাবে।");await loadMemberData();
    }catch(err){status("listing-status","জমা হয়নি: "+err.message,true);}
    finally{if(button)button.disabled=false;}
  });
  $("answer-submission-form")?.addEventListener("submit",e=>{e.preventDefault();saveAnswer(true).catch(err=>status("ans-status",err.message,true));});
  $("answer-submission-form")?.addEventListener("input",scheduleLocalAnswerDraft);
  $("answer-submission-form")?.addEventListener("change",scheduleLocalAnswerDraft);
  window.addEventListener("online",syncLocalAnswerDraft);
  $("ans-save-draft")?.addEventListener("click",()=>saveAnswer(false).catch(err=>status("ans-status",err.message,true)));
  $("ans-add")?.addEventListener("click",()=>addAnswerItem());
  $("member-demand-form")?.addEventListener("submit",e=>submitDemand(e).catch(err=>status("demand-form-status",err.message,true)));
  $("paper-order-form")?.addEventListener("submit",e=>submitPaperOrder(e).catch(err=>status("paper-order-status",err.message,true)));
  $("member-support-form")?.addEventListener("submit",e=>submitSupport(e).catch(err=>status("support-status",err.message,true)));
  $("answer-purchase-form")?.addEventListener("submit",e=>submitPurchase(e).catch(err=>status("answer-purchase-status",err.message,true)));
  $("answer-purchase-close")?.addEventListener("click",closePurchaseModal);
  $("answer-purchase-cancel")?.addEventListener("click",closePurchaseModal);
  $("answer-purchase-method")?.addEventListener("change",()=>{$("answer-purchase-instructions").textContent=cache.settings["payment_"+$("answer-purchase-method").value.toLowerCase()]||"পেমেন্টের নির্দেশনা অ্যাডমিনের কাছ থেকে সংগ্রহ করুন।";});
  $("qss-notification-sound-toggle")?.addEventListener("click",()=>{notificationSoundEnabled=!notificationSoundEnabled;localStorage.setItem("qss_member_notification_sound",String(notificationSoundEnabled));$("qss-notification-sound-toggle").textContent=notificationSoundEnabled?"🔊 শব্দ চালু":"🔇 শব্দ বন্ধ";if(notificationSoundEnabled)playMemberNotificationSound();});
  $("qss-notification-permission")?.addEventListener("click",async()=>{if(!("Notification" in window)){alert("এই ব্রাউজারে নোটিফিকেশন সুবিধা নেই।");return;}const p=await Notification.requestPermission();alert(p==="granted"?"ব্রাউজার নোটিফিকেশন চালু হয়েছে।":"ব্রাউজার নোটিফিকেশন অনুমতি দেওয়া হয়নি।");});
  $("paper-method")?.addEventListener("change",renderPaymentInstructions);
  $("practice-start")?.addEventListener("click",()=>startPractice().catch(e=>status("practice-result",e.message,true)));
  $("practice-submit")?.addEventListener("click",()=>submitPractice().catch(e=>status("practice-result",e.message,true)));
  document.addEventListener("submit",e=>{if(e.target?.id==="member-question-form")submitQuestion(e).catch(err=>status("member-question-status",err.message,true));});

  async function boot(){
    try{
      await loadMemberData();
      knownNotificationIds=new Set(cache.notifications.map(n=>n.notification_id));
      if($("qss-notification-sound-toggle"))$("qss-notification-sound-toggle").textContent=notificationSoundEnabled?"🔊 শব্দ চালু":"🔇 শব্দ বন্ধ";
      window.setInterval(()=>refreshMemberNotifications().catch(e=>console.warn("notification refresh",e)),60000);
      const draft=cache.submissions.find(x=>x.status==="draft");
      if(draft){currentDraft=draft;status("ans-status","আপনার একটি অসম্পূর্ণ খসড়া আছে। “খসড়া চালু করুন” বাটনে চাপ দিয়ে চালিয়ে যান।");}
      else{
        try{
          const raw=localStorage.getItem(localAnswerDraftKey());
          if(raw){
            const localDraft=JSON.parse(raw);
            if(confirm("এই ডিভাইসে আগে সংরক্ষিত একটি অসম্পূর্ণ উত্তরপত্র পাওয়া গেছে। সেটি পুনরুদ্ধার করবেন?")){
              restoreLocalAnswerDraft(localDraft);
            }
          }
        }catch(err){console.warn("QSS local draft restore",err);}
      }
    }catch(e){
      console.error("QSS member dashboard boot",e);
      status("member-welcome","সদস্যের তথ্য লোড করা যায়নি: "+e.message,true);
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot,{once:true});else boot();
})();