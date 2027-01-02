/* QSS account security: TOTP MFA and remote-session revocation. */
(() => {
  "use strict";
  if (window.__qssSecurityReady) return;
  window.__qssSecurityReady = true;
  const base = () => String(window.SUPABASE_URL || "").replace(/\/$/,"");
  const apiKey = () => window.SUPABASE_ANON_KEY || "";
  const page = document.body?.dataset?.qssPage || "";
  const isMember = page === "user-dashboard";
  const currentSession = () => isMember ? window.getMemberSession?.() : window.getAdminSession?.();
  const saveSession = s => {
    if (!s) return;
    const key = isMember ? "qss_member_session" : "qss_admin_session";
    try { localStorage.setItem(key, JSON.stringify(s)); } catch (_) {}
    const live = currentSession();
    if (live && s.access_token) Object.assign(live,s);
  };
  const esc = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function request(path, method, session, body) {
    const response = await fetch(base()+"/auth/v1/"+path,{
      method:method||"GET",
      headers:{apikey:apiKey(),Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},
      ...(body===undefined?{}:{body:JSON.stringify(body)})
    });
    const data = await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.msg||data.message||data.error_description||data.error||"নিরাপত্তা অনুরোধ ব্যর্থ হয়েছে ("+response.status+")");
    return data;
  }
  async function factors(session) {
    const data=await request("factors","GET",session);
    return [...(data.totp||[]),...(data.phone||[])];
  }
  window.qssRecordLoginEvent = async function(session) {
    if(!session?.access_token)return;
    try {
      const response=await fetch(base()+"/functions/v1/qss-security-events",{
        method:"POST",
        headers:{apikey:apiKey(),Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},
        body:"{}"
      });
      if(!response.ok)console.warn("QSS login event could not be recorded",response.status);
    } catch(e) { console.warn("QSS login event could not be recorded",e); }
  };
  function dialog(title, bodyHtml, buttons) {
    return new Promise(resolve=>{
      const old=document.getElementById("qss-security-dialog");old?.remove();
      const el=document.createElement("div");el.id="qss-security-dialog";
      el.innerHTML='<div class="qsd-shade"></div><section class="qsd-box" role="dialog" aria-modal="true"><h3>'+esc(title)+'</h3><div class="qsd-body">'+bodyHtml+'</div><div class="qsd-actions">'+buttons.map((b,i)=>'<button type="button" data-choice="'+i+'">'+esc(b.label)+'</button>').join("")+'</div></section>';
      if(!document.getElementById("qss-security-style")){
        const st=document.createElement("style");st.id="qss-security-style";st.textContent='#qss-security-dialog{position:fixed;inset:0;z-index:2147483100;display:grid;place-items:center;padding:16px}#qss-security-dialog .qsd-shade{position:absolute;inset:0;background:#071a16bb}#qss-security-dialog .qsd-box{position:relative;width:min(480px,100%);max-height:90vh;overflow:auto;background:var(--surface,#fff);color:var(--ink,#172b24);border-radius:14px;padding:18px;box-shadow:0 16px 60px #0005}#qss-security-dialog input{width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--line,#ccd9d1);border-radius:8px;margin:8px 0}#qss-security-dialog img{display:block;max-width:220px;max-height:220px;margin:10px auto}#qss-security-dialog .qsd-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:14px;flex-wrap:wrap}#qss-security-dialog button{padding:9px 13px;border:1px solid var(--line,#ccd9d1);border-radius:8px;background:var(--surface-soft,#f3f7f4);color:inherit;cursor:pointer}#qss-security-dialog [data-choice="0"]{background:#0b654d;color:#fff;border-color:#0b654d}#qss-security-dialog .qsd-error{color:#b42318}';document.head.appendChild(st);
      }
      document.body.appendChild(el);
      const finish=value=>{el.remove();resolve(value);};
      el.querySelector(".qsd-shade").addEventListener("click",()=>finish(null));
      el.querySelectorAll("[data-choice]").forEach(btn=>btn.addEventListener("click",()=>finish({index:Number(btn.dataset.choice),root:el})));
      el.querySelector("input")?.focus();
    });
  }
  async function challengeAndVerify(session,factorId,code) {
    const challenge=await request("factors/"+encodeURIComponent(factorId)+"/challenge","POST",session,{});
    const verified=await request("factors/"+encodeURIComponent(factorId)+"/verify","POST",session,{challenge_id:challenge.id,code:String(code).replace(/\D/g,"")});
    if(verified.access_token) {
      const next={...session,access_token:verified.access_token,refresh_token:verified.refresh_token||session.refresh_token,user:verified.user||session.user};
      saveSession(next); return next;
    }
    throw new Error("MFA যাচাই সম্পন্ন হলেও নতুন সেশন পাওয়া যায়নি। আবার লগইন করুন।");
  }
  window.qssVerifyLoginMfa = async function(session) {
    const list=await factors(session), available=list.filter(f=>f.factor_type==="totp"&&f.status==="verified");
    if(!available.length) return session;
    const factor=available[0];
    for(let attempt=0;attempt<3;attempt++){
      const choice=await dialog("দুই-ধাপ যাচাই","<p>আপনার Authenticator অ্যাপ থেকে ৬ সংখ্যার কোড দিন।</p><input id=\"qsd-code\" inputmode=\"numeric\" autocomplete=\"one-time-code\" maxlength=\"6\" placeholder=\"৬ সংখ্যার কোড\">",[{label:"যাচাই করুন"},{label:"বাতিল"}]);
      if(!choice||choice.index!==0) throw new Error("দুই-ধাপ যাচাই বাতিল করা হয়েছে।");
      const code=choice.root.querySelector("#qsd-code")?.value||"";
      if(!/^\d{6}$/.test(code)) { alert("সঠিক ৬ সংখ্যার কোড লিখুন।"); continue; }
      try { return await challengeAndVerify(session,factor.id,code); }
      catch(e) { alert("কোড যাচাই হয়নি: "+e.message); }
    }
    throw new Error("একাধিকবার ভুল কোড দেওয়া হয়েছে। আবার লগইন করুন।");
  };
  function mountPanel() {
    if(!isMember && page!=="admin-dashboard" && page!=="super-admin-hub") return;
    const anchor=isMember?document.querySelector("#member-dashboard .member-feature-home"):document.querySelector("#admin-area .admin-navigation");
    if(!anchor||document.getElementById("qss-account-security")) return false;
    const panel=document.createElement("section");panel.id="qss-account-security";panel.className="qss-account-security";
    panel.innerHTML='<div class="qss-security-head"><div><b>🔐 অ্যাকাউন্ট নিরাপত্তা</b><p>Authenticator 2FA এবং অন্য ডিভাইসের সেশন নিয়ন্ত্রণ</p></div><button type="button" id="qss-security-refresh">রিফ্রেশ</button></div><div id="qss-security-state">নিরাপত্তা তথ্য লোড হচ্ছে…</div><div class="qss-security-actions"><button type="button" id="qss-mfa-enroll">2FA চালু করুন</button><button type="button" id="qss-sessions-revoke">অন্য ডিভাইস থেকে লগআউট</button></div><small>সাম্প্রতিক লগইন ইতিহাস এখানে দেখা যাবে; Supabase ক্লায়েন্ট API সক্রিয় সেশনগুলোর পূর্ণ তালিকা প্রকাশ করে না, তবে অন্য সেশন বন্ধ করা যায়।</small>';
    const st=document.createElement("style");st.textContent='#qss-account-security{margin:12px 0 16px;padding:13px;border:1px solid var(--line,#dce8e1);border-radius:13px;background:var(--surface,#fff);color:var(--ink,inherit)}.qss-security-head{display:flex;justify-content:space-between;gap:10px;align-items:center}.qss-security-head p{margin:4px 0;font-size:12px;opacity:.75}.qss-security-actions{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.qss-security-actions button,.qss-security-head button,.qss-security-factor button{padding:8px 11px;border:1px solid var(--line,#ccd9d1);border-radius:8px;background:var(--surface-soft,#f3f7f4);color:inherit;cursor:pointer}.qss-account-security small{display:block;opacity:.72;line-height:1.45}.qss-security-factor{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--line,#e3ebe6)}';
    document.head.appendChild(st);anchor.parentNode.insertBefore(panel,anchor);
    panel.querySelector("#qss-security-refresh").addEventListener("click",loadPanel);
    panel.querySelector("#qss-mfa-enroll").addEventListener("click",enroll);
    panel.querySelector("#qss-sessions-revoke").addEventListener("click",revokeOthers);
    loadPanel();return true;
  }
  async function loadPanel() {
    const host=document.getElementById("qss-security-state"),s=currentSession();
    if(!host)return;if(!s?.access_token){host.textContent="লগইন সেশন পাওয়া যায়নি।";return;}
    try {
      const list=await factors(s),totp=list.filter(f=>f.factor_type==="totp");
      const historyUrl=base()+"/rest/v1/qss_login_events?select=created_at,device_label,user_agent&user_id=eq."+encodeURIComponent(s.user?.id||"")+"&order=created_at.desc&limit=8";
      const historyResponse=await fetch(historyUrl,{headers:{apikey:apiKey(),Authorization:"Bearer "+s.access_token}});
      const history=historyResponse.ok?await historyResponse.json().catch(()=>[]):[];
      host.innerHTML='<p>এই ব্রাউজার: <b>'+esc(/Android/i.test(navigator.userAgent)?"Android":/iPhone|iPad/i.test(navigator.userAgent)?"iPhone/iPad":/Windows/i.test(navigator.userAgent)?"Windows":/Mac/i.test(navigator.userAgent)?"Mac":"অন্যান্য ডিভাইস")+'</b> • বর্তমান সেশন</p>'+(totp.length?totp.map(f=>'<div class="qss-security-factor"><span>Authenticator 2FA — '+(f.status==="verified"?"চালু":"যাচাই হয়নি")+'</span>'+(f.status==="verified"?'<button type="button" data-remove="'+esc(f.id)+'">বন্ধ করুন</button>':'<span>অসম্পূর্ণ</span>')+'</div>').join(""):'<p>Authenticator 2FA এখনো চালু করা হয়নি।</p>')+'<div class="qss-security-factor"><b>সাম্প্রতিক লগইন</b></div>'+(history.length?history.map(h=>'<div class="qss-security-factor"><span>'+esc(h.device_label||"ডিভাইস")+'</span><time>'+esc(new Date(h.created_at).toLocaleString("bn-BD"))+'</time></div>').join(""):'<p>এখনো কোনো লগইন রেকর্ড নেই। পরবর্তী লগইন থেকে রেকর্ড জমা হবে।</p>');
      host.querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>disableFactor(b.dataset.remove)));
      const enroll=document.getElementById("qss-mfa-enroll");if(enroll)enroll.textContent=totp.some(f=>f.status==="verified")?"আরেকটি 2FA যুক্ত করুন":"2FA চালু করুন";
    } catch(e){host.textContent="নিরাপত্তা তথ্য পাওয়া যায়নি: "+e.message;}
  }
  async function enroll() {
    const s=currentSession();if(!s?.access_token)return alert("আগে লগইন করুন।");
    try {
      const data=await request("factors","POST",s,{factor_type:"totp",friendly_name:"QSS Authenticator"});
      const factorId=data.id, qr=data.totp?.qr_code, secret=data.totp?.secret;
      if(!factorId||!qr)throw new Error("Authenticator QR তৈরি হয়নি।");
      const choice=await dialog("Authenticator 2FA সেটআপ",'<p>Google Authenticator, Microsoft Authenticator বা অন্য TOTP অ্যাপে QR স্ক্যান করুন।</p><img alt="Authenticator QR" src="data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr)+'"><p><b>ম্যানুয়াল সিক্রেট</b></p><code>'+esc(secret)+'</code><input id="qsd-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="অ্যাপের ৬ সংখ্যার কোড">',[{label:"2FA যাচাই ও চালু"},{label:"বাতিল"}]);
      if(!choice||choice.index!==0){await request("factors/"+encodeURIComponent(factorId),"DELETE",s).catch(()=>{});return;}
      const code=choice.root.querySelector("#qsd-code")?.value||"";
      if(!/^\d{6}$/.test(code))throw new Error("সঠিক ৬ সংখ্যার কোড দিন।");
      const next=await challengeAndVerify(s,factorId,code);
      saveSession(next);alert("Authenticator 2FA সফলভাবে চালু হয়েছে।");await loadPanel();
    } catch(e){alert("2FA চালু করা যায়নি: "+e.message);}
  }
  async function disableFactor(id) {
    const s=currentSession();if(!confirm("Authenticator 2FA বন্ধ করতে চান?"))return;
    try {
      await request("factors/"+encodeURIComponent(id),"DELETE",s);
      const refreshed=await fetch(base()+"/auth/v1/token?grant_type=refresh_token",{method:"POST",headers:{apikey:apiKey(),"Content-Type":"application/json"},body:JSON.stringify({refresh_token:s.refresh_token})});
      const data=await refreshed.json().catch(()=>({}));
      if(!refreshed.ok||!data.access_token)throw new Error(data.msg||data.message||"সেশন রিফ্রেশ হয়নি।");
      saveSession({...s,access_token:data.access_token,refresh_token:data.refresh_token||s.refresh_token,user:data.user||s.user});
      alert("2FA ফ্যাক্টর বন্ধ করা হয়েছে।");
      await loadPanel();
    } catch(e){alert("2FA বন্ধ করা যায়নি: "+e.message);}
  }
  async function revokeOthers() {
    const s=currentSession();if(!s?.access_token)return;
    if(!confirm("এই ডিভাইস ছাড়া অন্য সব ডিভাইসের লগইন সেশন বন্ধ করবেন?"))return;
    try {await request("logout?scope=others","POST",s,{});alert("অন্য সব ডিভাইসের সেশন বন্ধ করার অনুরোধ সফল হয়েছে।");}
    catch(e){alert("অন্য সেশন বন্ধ করা যায়নি: "+e.message);}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{let n=0;const t=setInterval(()=>{if(mountPanel()||++n>20)clearInterval(t);},250);});
  else {let n=0;const t=setInterval(()=>{if(mountPanel()||++n>20)clearInterval(t);},250);}
})();