/* ============================================================
   QSS Admin Module Loader
   Loads /admin/modules/*.html fragments into #admin-module-container
   and triggers their render functions.
   ============================================================ */
(function () {
  "use strict";

  const MODULES = [
    "manage-questions", "manage-paper-boards", "manage-paper-classes", "manage-paper-subjects",
    "manage-answer-submissions", "manage-member-demands", "manage-answer-sales",
    "manage-past-papers", "manage-question-volumes", "manage-answer-volumes",
    "manage-paper-orders", "manage-paper-payments", "manage-invoices",
    "manage-books", "manage-users", "manage-orders", "manage-payments",
    "manage-marhala", "manage-categories", "manage-promo", "manage-homepage",
    "manage-settings", "manage-practice", "manage-notifications", "manage-audit",
    "manage-support", "manage-library", "manage-reports", "manage-admins"
  ];

  const BASE = "/admin/modules/";
  const container = () => document.getElementById("admin-module-container");

  async function loadOne(name) {
    const host = container(); if (!host) return;
    const existing = host.querySelector("#" + name);
    if (existing) return;
    try {
      const r = await fetch(BASE + name + ".html", { cache: "no-cache" });
      if (!r.ok) { console.warn("Module load failed:", name, r.status); return; }
      const html = await r.text();
      const wrapper = document.createElement("div");
      wrapper.innerHTML = html;
      // Execute scripts inside the fragment
      wrapper.querySelectorAll("script").forEach((oldScript) => {
        const s = document.createElement("script");
        if (oldScript.src) s.src = oldScript.src;
        else s.textContent = oldScript.textContent;
        oldScript.parentNode.replaceChild(s, oldScript);
      });
      host.appendChild(wrapper);
    } catch (e) { console.warn("Module error:", name, e); }
  }

  async function loadAll() {
    const host = container(); if (!host) return;
    // Sequentially to preserve render order & avoid race
    for (const name of MODULES) {
      await loadOne(name);
    }
    // Trigger admin load + render after all modules in DOM
    if (window.adminSession && typeof window.loadAdmin === "function") {
      await window.loadAdmin();
    }
  }

  async function init() {
    const session = typeof window.getAdminSession === "function"
      ? window.getAdminSession()
      : window.adminSession;
    if (!session) return;
    const meta = session.user?.app_metadata || {};
    if (meta.role !== "super_admin" && meta.qss_super_admin !== true) {
      localStorage.removeItem("qss_admin_session");
      window.adminSession = null;
      window.location.replace("/admin_panel.html");
      return;
    }
    await loadAll();
  }

  // Expose
  window.qssAdminLoader = { loadOne, loadAll };

  // Run when document is ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(init, 300));
  } else {
    setTimeout(init, 300);
  }

  // Re-run loadAll after admin login
  window.addEventListener("qss-admin-login-success", () => setTimeout(init, 200));
})();