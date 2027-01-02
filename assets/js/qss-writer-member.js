(() => {
 "use strict";
 const root=()=>document.getElementById("qss-writer-subject-center");
 const host=()=>document.getElementById("qss-writer-subject-center-content");
 const api=(...args)=>window.api(...args);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const labels={pending:"এডমিনের যাচাইয়ের অপেক্ষায়",approved:"অনুমোদিত — উত্তরপত্র জমা দিন",in_progress:"উত্তরপত্রের কাজ চলমান",submitted:"উত্তরপত্র জমা হয়েছে — যাচাই চলছে",completed:"সম্পন্ন ও অনুমোদিত",rejected:"প্রত্যাখ্যাত",needs_reselection:"বিকল্প বিষয় নির্বাচন প্রয়োজন",cancelled:"বাতিল"};
 let busy=false;
 async function loadData(){
  const [apps,assignments,classes,subjects,locks]=await Promise.all([
   api("qss_writer_applications","GET","select=*&order=created_at.desc&limit=1"),
   api("qss_writer_subject_assignments","GET","select=*&order=created_at.desc"),
   api("paper_classes","GET","select=board_name,madrasa_gender,class_name,is_active,sort_order&is_active=eq.true&order=sort_order.asc"),
   api("paper_subjects","GET","select=subject_id,board,class_name,subject_name,madrasa_gender,is_active&is_active=eq.true&order=subject_name.asc"),
   api("rpc/qss_public_writer_subject_locks","POST","",{})
  ]);
  return {app:apps?.[0]||null,assignments:Array.isArray(assignments)?assignments:[],classes,subjects,locks:Array.isArray(locks)?locks:[]};
 }
 function subjectCard(n,optional){
  return '<div class="qss-writer-member-card" data-writer-card="'+n+'"><b>বিষয় '+n+(optional?" (ঐচ্ছিক)":" *")+'</b>'+
   '<div class="field"><label>মাদরাসার ধরন *</label><select data-gender><option value="">নির্বাচন করুন</option><option value="male">পুরুষ</option><option value="female">মহিলা</option></select></div>'+
   '<div class="field"><label>বোর্ড *</label><select data-board disabled><option value="">প্রথমে ধরন নির্বাচন করুন</option></select></div>'+
   '<div class="field"><label>শ্রেণী / জামায়াত *</label><select data-class disabled><option value="">প্রথমে বোর্ড নির্বাচন করুন</option></select></div>'+
   '<div class="field"><label>কিতাব / বিষয় *</label><select data-subject disabled><option value="">প্রথমে শ্রেণী নির্বাচন করুন</option></select><small data-hint class="qss-writer-member-hint"></small></div>'+
   '<div class="field"><label>উত্তর লেখার মাধ্যম *</label><select data-language><option value="">নির্বাচন করুন</option><option value="arabic">আরবি</option><option value="bangla">বাংলা</option><option value="arabic_bangla">আরবি ও বাংলা</option></select></div></div>';
 }
 function setupCard(card,data){
  const gender=card.querySelector("[data-gender]"),board=card.querySelector("[data-board]"),cls=card.querySelector("[data-class]"),sub=card.querySelector("[data-subject]"),hint=card.querySelector("[data-hint]");
  const reset=(el,t)=>{el.innerHTML='<option value="">'+t+'</option>';el.disabled=true;};
  gender.addEventListener("change",()=>{
   const rows=data.classes.filter(x=>x.madrasa_gender===gender.value);
   const boards=[...new Set(rows.map(x=>x.board_name))].sort((a,b)=>a.localeCompare(b,"bn"));
   board.innerHTML='<option value="">বোর্ড নির্বাচন করুন</option>'+boards.map(x=>'<option>'+esc(x)+'</option>').join("");board.disabled=!boards.length;
   reset(cls,"প্রথমে বোর্ড নির্বাচন করুন");reset(sub,"প্রথমে শ্রেণী নির্বাচন করুন");hint.textContent="";
  });
  board.addEventListener("change",()=>{
   const rows=data.classes.filter(x=>x.madrasa_gender===gender.value&&x.board_name===board.value);
   const names=[...new Set(rows.map(x=>x.class_name))];
   cls.innerHTML='<option value="">শ্রেণী নির্বাচন করুন</option>'+names.map(x=>'<option>'+esc(x)+'</option>').join("");cls.disabled=!names.length;
   reset(sub,"প্রথমে শ্রেণী নির্বাচন করুন");hint.textContent="";
  });
  cls.addEventListener("change",()=>{
   const rows=data.subjects.filter(x=>x.madrasa_gender===gender.value&&x.board===board.value&&x.class_name===cls.value);
   sub.innerHTML='<option value="">কিতাব নির্বাচন করুন</option>';
   rows.forEach(x=>{
    const lock=data.locks.find(l=>l.madrasa_gender===x.madrasa_gender&&l.board_name===x.board&&l.class_name===x.class_name&&l.subject_id===x.subject_id);
    const opt=document.createElement("option");opt.value=x.subject_id;
    opt.textContent=x.subject_name+(lock?" — কাজ চলমান ("+lock.writer_name+(lock.writer_code_suffix?" • আইডি …"+lock.writer_code_suffix:"")+")":"");
    if(lock)opt.disabled=true;sub.appendChild(opt);
   });
   sub.disabled=!rows.length;
   hint.textContent=rows.some(x=>data.locks.some(l=>l.subject_id===x.subject_id&&l.madrasa_gender===x.madrasa_gender&&l.board_name===x.board&&l.class_name===x.class_name))?"লক করা বিষয় নির্বাচন করা যাবে না।":"";
  });
 }
 function renderAssignments(rows){
  if(!rows.length)return '<p class="sub">এখনো কোনো বিষয় বরাদ্দ নেই।</p>';
  return '<div class="qss-writer-member-list">'+rows.map(a=>'<div class="qss-writer-member-row"><b>'+esc(a.subject_name)+'</b><span>'+esc(a.madrasa_gender==="female"?"মহিলা":"পুরুষ")+' · '+esc(a.board_name)+' · '+esc(a.class_name)+'</span><small>'+esc(a.answer_language==="arabic"?"আরবি":a.answer_language==="bangla"?"বাংলা":"আরবি ও বাংলা")+' · '+esc(labels[a.status]||a.status)+'</small></div>').join("")+'</div>';
 }
 function render(data){
  const box=root(),target=host();if(!box||!target)return;
  if(!data.app){box.hidden=true;return;}
  box.hidden=false;
  const rows=data.assignments.filter(a=>a.application_id===data.app.application_id);
  const active=rows.filter(a=>["pending","approved","in_progress","submitted"].includes(a.status)).length;
  const canChoose=["completed","rejected","needs_reselection"].includes(data.app.status);
  const remaining=data.app.status==="needs_reselection"?Math.max(0,2-active):2;
  target.innerHTML='<p class="sub">আবেদনের অবস্থা: <b>'+esc(labels[data.app.status]||data.app.status)+'</b></p>'+
   (data.app.admin_note?'<p class="sub">এডমিনের মন্তব্য: '+esc(data.app.admin_note)+'</p>':'')+
   renderAssignments(rows)+
   (canChoose&&remaining>0?'<div class="qss-writer-member-select"><h4>'+(data.app.status==="needs_reselection"?"বিকল্প বিষয় নির্বাচন":"নতুন বিষয় নির্বাচন")+'</h4><p class="sub">একসঙ্গে সর্বোচ্চ ২টি সক্রিয় বিষয় নেওয়া যাবে। '+(data.app.status==="needs_reselection"?"আপনার "+active+"টি বিষয় ইতিমধ্যে বরাদ্দ আছে; আরও "+remaining+"টি যোগ করতে পারবেন।":"আগের বিষয়গুলোর উত্তরপত্র অনুমোদিত হয়েছে। নতুন বিষয় বেছে নিন।")+'</p><form id="qss-writer-member-select-form">'+subjectCard(1,false)+(remaining>1?'<button type="button" class="btn btn-soft btn-small" id="qss-writer-member-add">＋ দ্বিতীয় বিষয়</button>'+subjectCard(2,true):"")+'<button class="btn btn-primary" type="submit">বিষয়ের আবেদন জমা দিন</button><p id="qss-writer-member-status" class="status" aria-live="polite"></p></form></div>':'<p class="sub">নতুন বিষয় নির্বাচন করতে হলে বর্তমান বরাদ্দকৃত সব উত্তরপত্র সম্পূর্ণ জমা ও অনুমোদিত হতে হবে।');
  const form=document.getElementById("qss-writer-member-select-form");if(!form)return;
  const cards=[...form.querySelectorAll("[data-writer-card]")];cards.forEach(c=>setupCard(c,data));
  const add=document.getElementById("qss-writer-member-add"),second=cards[1];
  if(add&&second){second.hidden=true;add.addEventListener("click",()=>{second.hidden=false;second.querySelectorAll("select").forEach(x=>x.required=true);add.hidden=true;});}
  form.addEventListener("submit",async e=>{
   e.preventDefault();if(busy)return;
   const status=document.getElementById("qss-writer-member-status");
   const chosen=cards.filter(c=>!c.hidden).map(c=>({
    madrasa_gender:c.querySelector("[data-gender]").value,
    board_name:c.querySelector("[data-board]").value,
    class_name:c.querySelector("[data-class]").value,
    subject_id:c.querySelector("[data-subject]").value,
    answer_language:c.querySelector("[data-language]").value
   }));
   if(chosen.some(x=>!x.madrasa_gender||!x.board_name||!x.class_name||!x.subject_id||!x.answer_language)){status.textContent="প্রতিটি নির্বাচিত বিষয়ের সব তথ্য পূরণ করুন।";return;}
   if(new Set(chosen.map(x=>x.subject_id)).size!==chosen.length){status.textContent="একই বিষয় একাধিকবার নির্বাচন করা যাবে না।";return;}
   busy=true;status.textContent="আবেদন জমা হচ্ছে...";
   try{await api("rpc/qss_member_request_writer_subjects","POST","",{p_subjects:chosen.map(x=>({subject_id:x.subject_id,answer_language:x.answer_language}))});status.textContent="বিষয়ের আবেদন জমা হয়েছে। এডমিন অনুমোদনের অপেক্ষায়।";await window.qssRefreshWriterCenter();}
   catch(err){status.textContent="আবেদন জমা হয়নি: "+err.message;}
   finally{busy=false;}
  });
 }
 window.qssRefreshWriterCenter=async function(){
  const box=root();if(!box||busy)return;
  try{const data=await loadData();render(data);}catch(err){if(host())host().innerHTML='<p class="status">'+esc(err.message)+'</p>';}
 };
 const style=document.createElement("style");
 style.textContent='#qss-writer-subject-center .qss-writer-member-card{padding:10px;margin:10px 0;border:1px solid var(--line);border-radius:10px;background:var(--surface)}#qss-writer-subject-center .qss-writer-member-card .field{margin:8px 0}#qss-writer-subject-center .qss-writer-member-card select{width:100%;min-height:38px}#qss-writer-subject-center .qss-writer-member-hint{display:block;color:#a35a12;font-size:12px;margin-top:4px}#qss-writer-subject-center .qss-writer-member-row{display:flex;flex-direction:column;gap:3px;padding:8px;border-bottom:1px solid var(--line)}#qss-writer-subject-center .qss-writer-member-row span,#qss-writer-subject-center .qss-writer-member-row small{font-size:12px;color:var(--muted)}#qss-writer-subject-center .qss-writer-member-select{margin-top:12px;padding-top:10px;border-top:1px solid var(--line)}#qss-writer-subject-center select{max-width:100%}';
 document.head.appendChild(style);
})();