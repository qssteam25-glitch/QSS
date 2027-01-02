/* QSS PDF Reader — pinned PDF.js viewer with per-user bookmarks and reading progress. */
(() => {
  "use strict";
  if (window.__qssPdfReaderReady) return;
  window.__qssPdfReaderReady = true;
  const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  let libraryPromise = null, task = null, pdf = null, pageNo = 1, scale = 1.15, sourceUrl = "", sourceKey = "", rendering = false, queuedPage = null;
  const userId = () => {
    try { return (window.getMemberSession?.() || window.getAdminSession?.() || {}).user?.id || "guest"; }
    catch (_) { return "guest"; }
  };
  const storeKey = suffix => "qss_pdf_" + suffix + "_" + userId() + "_" + sourceKey;
  const safeText = s => String(s || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const loadLibrary = () => {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (libraryPromise) return libraryPromise;
    libraryPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script"); s.src = PDFJS; s.async = true;
      s.onload = () => window.pdfjsLib ? resolve(window.pdfjsLib) : reject(new Error("PDF রিডার লাইব্রেরি পাওয়া যায়নি।"));
      s.onerror = () => reject(new Error("PDF রিডার লোড হয়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।"));
      document.head.appendChild(s);
    });
    return libraryPromise;
  };
  function mount() {
    if (document.getElementById("qss-pdf-reader")) return document.getElementById("qss-pdf-reader");
    const root = document.createElement("div");
    root.id = "qss-pdf-reader";
    root.hidden = true;
    root.innerHTML = '<div class="qpr-backdrop"></div><section class="qpr-dialog" role="dialog" aria-modal="true" aria-label="PDF রিডার"><header class="qpr-head"><b id="qpr-title">PDF রিডার</b><button type="button" data-qpr="close" aria-label="বন্ধ">✕</button></header><nav class="qpr-tools"><button type="button" data-qpr="prev">←</button><label>পৃষ্ঠা <input id="qpr-page" type="number" min="1" value="1"></label><span id="qpr-count">/ —</span><button type="button" data-qpr="next">→</button><button type="button" data-qpr="zoomout">−</button><button type="button" data-qpr="zoomin">+</button><button type="button" data-qpr="bookmark">☆ বুকমার্ক</button><button type="button" data-qpr="resume">শেষ পৃষ্ঠা</button></nav><div class="qpr-search"><input id="qpr-search" type="search" placeholder="PDF-এর লেখা খুঁজুন"><button type="button" data-qpr="search">খুঁজুন</button><span id="qpr-search-status" aria-live="polite"></span></div><main class="qpr-stage"><div id="qpr-loading">PDF লোড হচ্ছে…</div><canvas id="qpr-canvas"></canvas></main><footer class="qpr-foot"><span id="qpr-status">পৃষ্ঠা প্রস্তুত হচ্ছে</span><div id="qpr-bookmarks"></div></footer></section>';
    const style = document.createElement("style");
    style.textContent = '#qss-pdf-reader{position:fixed;inset:0;z-index:2147483000}#qss-pdf-reader[hidden]{display:none}.qpr-backdrop{position:absolute;inset:0;background:#071a16dd}.qpr-dialog{position:absolute;inset:2.5vh 2vw;background:var(--surface,#fff);color:var(--ink,#172b24);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 18px 70px #0007}.qpr-head,.qpr-tools,.qpr-search,.qpr-foot{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line,#dce8e1);flex-wrap:wrap}.qpr-head{justify-content:space-between}.qpr-head button,.qpr-tools button,.qpr-search button{border:1px solid var(--line,#cbd9d1);background:var(--surface-soft,#f3f7f4);color:inherit;border-radius:7px;padding:7px 10px;cursor:pointer}.qpr-tools label{display:flex;align-items:center;gap:5px}.qpr-tools input{width:64px;padding:6px;border:1px solid var(--line,#cbd9d1);border-radius:6px}.qpr-search input{flex:1;min-width:130px;padding:8px;border:1px solid var(--line,#cbd9d1);border-radius:7px}.qpr-stage{flex:1;min-height:0;overflow:auto;background:#68736e;display:flex;justify-content:center;align-items:flex-start;padding:16px}.qpr-stage canvas{max-width:none;background:white;box-shadow:0 3px 16px #0005}.qpr-foot{justify-content:space-between;font-size:12px;min-height:38px}.qpr-bookmark{border:0;background:transparent;color:inherit;text-decoration:underline;cursor:pointer;margin:0 4px}.qpr-highlight{background:#ffe56b}.qpr-dialog button:disabled{opacity:.4;cursor:not-allowed}@media(max-width:650px){.qpr-dialog{inset:0;border-radius:0}.qpr-tools{gap:5px;padding:6px}.qpr-tools button{padding:6px 7px;font-size:12px}.qpr-stage{padding:7px}.qpr-foot{align-items:flex-start;flex-direction:column}}';
    document.head.appendChild(style); document.body.appendChild(root);
    root.addEventListener("click", e => {
      const action = e.target.closest("[data-qpr]")?.dataset.qpr;
      if (action) handle(action);
      if (e.target.classList.contains("qpr-backdrop")) close();
      const mark = e.target.closest("[data-qpr-page]");
      if (mark) goTo(Number(mark.dataset.qprPage));
    });
    root.querySelector("#qpr-page").addEventListener("change", e => goTo(Number(e.target.value)));
    root.querySelector("#qpr-search").addEventListener("keydown", e => { if (e.key === "Enter") handle("search"); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !root.hidden) close(); });
    return root;
  }
  const root = () => mount();
  function savedPage() { try { return Number(localStorage.getItem(storeKey("page")) || 1); } catch (_) { return 1; } }
  function savePage() { try { localStorage.setItem(storeKey("page"), String(pageNo)); } catch (_) {} }
  function bookmarks() { try { return JSON.parse(localStorage.getItem(storeKey("marks")) || "[]"); } catch (_) { return []; } }
  function saveBookmarks(items) { try { localStorage.setItem(storeKey("marks"), JSON.stringify(items.slice(0,100))); } catch (_) {} }
  function renderBookmarks() {
    const host = root().querySelector("#qpr-bookmarks"), items = bookmarks();
    host.innerHTML = items.length ? "বুকমার্ক: " + items.map(p => '<button class="qpr-bookmark" type="button" data-qpr-page="'+p+'">'+p+'</button>').join("") : "কোনো বুকমার্ক নেই";
    const exists = items.includes(pageNo);
    root().querySelector('[data-qpr="bookmark"]').textContent = exists ? "★ বুকমার্ক সরান" : "☆ বুকমার্ক";
  }
  async function renderPage(n) {
    if (!pdf) return;
    n = Math.max(1, Math.min(pdf.numPages, Math.floor(n || 1)));
    if (rendering) { queuedPage = n; return; }
    rendering = true; pageNo = n;
    try {
      const page = await pdf.getPage(pageNo), viewport = page.getViewport({scale});
      const canvas = root().querySelector("#qpr-canvas"), ctx = canvas.getContext("2d");
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * ratio); canvas.height = Math.floor(viewport.height * ratio);
      canvas.style.width = Math.floor(viewport.width) + "px"; canvas.style.height = Math.floor(viewport.height) + "px";
      await page.render({canvasContext:ctx,viewport,transform:ratio===1?null:[ratio,0,0,ratio,0,0]}).promise;
      root().querySelector("#qpr-page").value = String(pageNo);
      root().querySelector("#qpr-count").textContent = "/ " + pdf.numPages;
      root().querySelector("#qpr-status").textContent = "পৃষ্ঠা " + pageNo + " / " + pdf.numPages;
      root().querySelector("#qpr-loading").hidden = true;
      savePage(); renderBookmarks();
    } catch (e) { root().querySelector("#qpr-status").textContent = "পৃষ্ঠা দেখানো যায়নি: " + e.message; }
    rendering = false;
    if (queuedPage !== null) { const next=queuedPage; queuedPage=null; renderPage(next); }
  }
  async function goTo(n) { await renderPage(n); }
  async function searchText() {
    if (!pdf) return;
    const term = root().querySelector("#qpr-search").value.trim().toLocaleLowerCase();
    const status = root().querySelector("#qpr-search-status");
    if (!term) { status.textContent = "লেখা লিখুন"; return; }
    status.textContent = "খোঁজা হচ্ছে…";
    for (let p = pageNo; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p), text = await page.getTextContent();
      const joined = text.items.map(x => x.str || "").join(" ").toLocaleLowerCase();
      if (joined.includes(term)) { await goTo(p); status.textContent = "পৃষ্ঠা " + p + "-এ পাওয়া গেছে"; return; }
    }
    for (let p = 1; p < pageNo; p++) {
      const page = await pdf.getPage(p), text = await page.getTextContent();
      if (text.items.map(x => x.str || "").join(" ").toLocaleLowerCase().includes(term)) { await goTo(p); status.textContent = "পৃষ্ঠা " + p + "-এ পাওয়া গেছে"; return; }
    }
    status.textContent = "কোনো ফল পাওয়া যায়নি";
  }
  async function handle(action) {
    if (action === "close") return close();
    if (action === "prev") return goTo(pageNo-1);
    if (action === "next") return goTo(pageNo+1);
    if (action === "zoomin" || action === "zoomout") { scale=Math.max(.5,Math.min(3,scale+(action==="zoomin"?.2:-.2))); return renderPage(pageNo); }
    if (action === "search") return searchText();
    if (action === "resume") return goTo(savedPage());
    if (action === "bookmark") { const list=bookmarks(); saveBookmarks(list.includes(pageNo)?list.filter(x=>x!==pageNo):[...list,pageNo].sort((a,b)=>a-b)); return renderBookmarks(); }
  }
  function close() {
    const el = root(); el.hidden = true;
    if (task) { try { task.destroy(); } catch (_) {} task=null; }
    pdf=null; rendering=false; queuedPage=null;
  }
  async function open(url, title) {
    sourceUrl = String(url); 
    try { const u = new URL(sourceUrl, location.href); sourceKey = decodeURIComponent(u.pathname).replace(/\/+/g,"/"); }
    catch (_) { sourceKey = sourceUrl.split("?")[0]; }
    const el = root(); el.hidden = false;
    el.querySelector("#qpr-title").textContent = title || "PDF রিডার";
    el.querySelector("#qpr-loading").hidden = false;
    el.querySelector("#qpr-loading").textContent = "PDF লোড হচ্ছে…";
    el.querySelector("#qpr-status").textContent = "লোড হচ্ছে";
    try {
      const lib = await loadLibrary(); lib.GlobalWorkerOptions.workerSrc = WORKER;
      if (task) { try { task.destroy(); } catch (_) {} }
      task = lib.getDocument({url:sourceUrl,withCredentials:false});
      pdf = await task.promise;
      scale = window.innerWidth < 650 ? .8 : 1.15;
      await renderPage(Math.min(savedPage(),pdf.numPages));
    } catch (e) {
      el.querySelector("#qpr-loading").hidden = false;
      const loading=el.querySelector("#qpr-loading");
      loading.textContent = "PDF রিডার চালু করা যায়নি: " + (e?.message || "অজানা সমস্যা") + "।";
      const fallback=document.createElement("button");
      fallback.type="button";fallback.textContent="নতুন ট্যাবে PDF খুলুন";
      fallback.style.cssText="display:block;margin:12px auto;padding:9px 14px;border-radius:8px;border:1px solid #aaa;cursor:pointer";
      fallback.addEventListener("click",()=>nativeOpen(sourceUrl,"_blank","noopener"));
      loading.appendChild(fallback);
      el.querySelector("#qpr-status").textContent = "PDF লোড ব্যর্থ";
      console.error("QSS PDF reader:",e);
    }
  }
  window.qssOpenPdfReader = open;
  window.qssClosePdfReader = close;
  const nativeOpen = window.open.bind(window);
  window.open = function(url, target, features) {
    if (typeof url === "string" && /^https?:/i.test(url) && (/\.pdf(?:$|[?#])/i.test(url) || /\/storage\/v1\/object\/sign\/.*\.pdf/i.test(url))) {
      open(url, "QSS PDF রিডার"); return null;
    }
    return nativeOpen(url, target, features);
  };
})();