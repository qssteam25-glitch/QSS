(() => {
  "use strict";
  const isMember = document.body?.dataset?.qssPage === "user-dashboard";
  const root = () => isMember ? document.getElementById("member-dashboard") : document.getElementById("admin-area");
  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
  const norm = value => String(value || "").toLocaleLowerCase("bn").replace(/\s+/g," ").trim();
  function mount() {
    if (document.getElementById("qss-smart-search")) return true;
    const anchor = isMember ? document.querySelector("#member-dashboard .member-feature-home") : document.querySelector("#admin-area .admin-navigation");
    if (!anchor) return false;
    const wrap = document.createElement("section");
    wrap.id = "qss-smart-search";
    wrap.className = "qss-smart-search";
    wrap.innerHTML = '<label for="qss-smart-search-input">🔎 স্মার্ট সার্চ</label><input id="qss-smart-search-input" type="search" autocomplete="off" placeholder="প্রশ্নপত্র, উত্তরপত্র, বই, অর্ডার, সদস্য বা নোটিশ খুঁজুন"><div id="qss-smart-search-results" class="qss-smart-search-results" aria-live="polite" hidden></div>';
    anchor.parentNode.insertBefore(wrap, anchor);
    const style = document.createElement("style");
    style.textContent = '#qss-smart-search{margin:12px 0 16px;padding:12px;border:1px solid var(--line,#dce8e1);border-radius:14px;background:var(--surface,#fff)}#qss-smart-search label{display:block;font-weight:800;margin-bottom:7px}#qss-smart-search input{width:100%;min-height:42px;padding:9px 12px;border:1px solid var(--line,#dce8e1);border-radius:9px;background:var(--surface,#fff);color:var(--ink,inherit)}.qss-smart-search-results{display:grid;gap:6px;margin-top:9px;max-height:340px;overflow:auto}.qss-smart-search-results button{width:100%;text-align:left;padding:10px;border:1px solid var(--line,#dce8e1);border-radius:9px;background:var(--surface-soft,#f6faf7);color:var(--ink,inherit);cursor:pointer}.qss-smart-search-results button small{display:block;opacity:.7;margin-top:3px}.qss-smart-search-empty{padding:10px;opacity:.7}';
    document.head.appendChild(style);
    const input = wrap.querySelector("input");
    const results = wrap.querySelector("#qss-smart-search-results");
    let matches = [];
    const selectors = isMember
      ? ".member-feature-tile,.paper-order-card,.paper-order-box .paper-order-card,.member-overview-panel,.paper-order-box table tbody tr"
      : ".admin-shortcuts a,.paper-order-admin,.qss-admin-data-table tbody tr,.table-wrap tbody tr,.admin-panel .stats > *";
    function search() {
      const q = norm(input.value);
      results.replaceChildren();
      matches = [];
      if (!q) { results.hidden = true; return; }
      const scope = root();
      const nodes = scope ? [...scope.querySelectorAll(selectors)] : [];
      const seen = new Set();
      for (const node of nodes) {
        if (node.closest("#qss-smart-search") || node.hidden || seen.has(node)) continue;
        const text = norm(node.innerText || node.textContent);
        if (!text.includes(q)) continue;
        seen.add(node);
        matches.push(node);
        if (matches.length >= 30) break;
      }
      results.hidden = false;
      if (!matches.length) {
        results.innerHTML = '<div class="qss-smart-search-empty">কোনো মিল পাওয়া যায়নি। বানান বা অন্য শব্দ দিয়ে চেষ্টা করুন।</div>';
        return;
      }
      results.innerHTML = matches.map((node, i) => {
        const raw = (node.innerText || node.textContent || "").replace(/\s+/g," ").trim();
        const title = raw.slice(0, 100) || "মিল পাওয়া রেকর্ড";
        const section = node.closest("section[id],article[id]") || node.closest(".admin-panel[id]");
        const context = section?.querySelector("h2,h3,h4")?.textContent || (isMember ? "সদস্য ড্যাশবোর্ড" : "অ্যাডমিন ড্যাশবোর্ড");
        return '<button type="button" data-qss-search-index="' + i + '">' + esc(title) + '<small>' + esc(context) + '</small></button>';
      }).join("");
    }
    input.addEventListener("input", search);
    results.addEventListener("click", event => {
      const button = event.target.closest("[data-qss-search-index]");
      if (!button) return;
      const node = matches[Number(button.dataset.qssSearchIndex)];
      if (!node) return;
      const section = node.closest("section[id],article[id]") || node.closest(".admin-panel[id]");
      if (section?.id) location.hash = "#" + section.id;
      node.scrollIntoView({behavior:"smooth",block:"center"});
      node.setAttribute("tabindex","-1");
      node.focus({preventScroll:true});
      results.hidden = true;
    });
    return true;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { mount(); }, {once:true});
  else mount();
  const observer = new MutationObserver(() => { if (!document.getElementById("qss-smart-search")) mount(); });
  observer.observe(document.documentElement, {childList:true,subtree:true});
})();
