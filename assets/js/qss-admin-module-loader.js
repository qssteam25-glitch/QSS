/* ============================================================
   QSS Admin Module Loader
   Loads permission-aware admin modules into #admin-module-container.
   ============================================================ */
(function () {
  "use strict";

  const MODULES = [
    "manage-questions", "manage-paper-boards", "manage-paper-classes", "manage-paper-subjects",
    "manage-answer-submissions", "manage-writer-applications", "manage-member-earnings", "manage-member-demands", "manage-answer-sales",
    "manage-past-papers", "manage-question-volumes", "manage-answer-volumes",
    "manage-paper-orders", "manage-paper-payments", "manage-invoices",
    "manage-books", "manage-users", "manage-orders", "manage-payments",
    "manage-marhala", "manage-categories", "manage-promo", "manage-homepage",
    "manage-settings", "manage-practice", "manage-notifications", "manage-audit",
    "manage-support", "manage-library", "manage-reports", "manage-admins"
  ];

  const MODULE_PERMISSIONS = {
    "manage-questions": "questions",
    "manage-paper-boards": "paper_boards",
    "manage-paper-classes": "paper_classes",
    "manage-paper-subjects": "paper_subjects",
    "manage-answer-submissions": "answer_submissions",\n    "manage-writer-applications": "answer_submissions",
    "manage-member-earnings": "earnings",
    "manage-member-demands": "member_demands",
    "manage-answer-sales": "answer_sales",
    "manage-past-papers": "past_papers",
    "manage-question-volumes": "question_volumes",
    "manage-answer-volumes": "answer_volumes",
    "manage-paper-orders": "paper_orders",
    "manage-paper-payments": "paper_payments",
    "manage-invoices": "invoices",
    "manage-books": "books",
    "manage-users": "users",
    "manage-orders": "orders",
    "manage-payments": "payments",
    "manage-marhala": "books",
    "manage-categories": "books",
    "manage-promo": "promo",
    "manage-homepage": "homepage",
    "manage-settings": "settings",
    "manage-practice": "practice",
    "manage-notifications": "notifications",
    "manage-audit": "audit",
    "manage-support": "support",
    "manage-library": "library",
    "manage-reports": "reports",
    "manage-admins": "admins"
  };

  const BASE = "/";
  const container = () => document.getElementById("admin-module-container");

  // Prevent duplicate module insertion when init/login events overlap.
  const moduleLoads = new Map();
  let loadAllPromise = null;

  function loadOne(name) {
    const host = container();
    if (!host || host.querySelector("#" + name)) return Promise.resolve();
    if (moduleLoads.has(name)) return moduleLoads.get(name);

    const task = (async () => {
      try {
        // Recheck after the in-flight guard is acquired.
        if (host.querySelector("#" + name)) return;
        const response = await fetch(BASE + name + ".html", { cache: "no-cache" });
        if (!response.ok) {
          console.warn("Module load failed:", name, response.status);
          return;
        }
        const html = await response.text();
        // Another load path may have inserted it while the response was pending.
        if (host.querySelector("#" + name)) return;
        const wrapper = document.createElement("div");
        wrapper.innerHTML = html;
        wrapper.querySelectorAll("script").forEach(oldScript => {
          const script = document.createElement("script");
          if (oldScript.src) script.src = oldScript.src;
          else script.textContent = oldScript.textContent;
          oldScript.parentNode.replaceChild(script, oldScript);
        });
        host.appendChild(wrapper);
      } catch (error) {
        console.warn("Module error:", name, error);
      }
    })().finally(() => {
      moduleLoads.delete(name);
    });

    moduleLoads.set(name, task);
    return task;
  }

  // Remove stale placeholder clones left by older module renders.
  // The real answer-volume controls are the named form fields.
  function dedupeAnswerVolumeFields() {
    const ids = [
      "admin-answer-volume-board",
      "admin-answer-volume-class",
      "admin-answer-volume-gender",
      "admin-answer-volume-subject"
    ];
    for (const id of ids) {
      const matches = Array.from(document.querySelectorAll('[id="' + id + '"]'));
      if (matches.length < 2) continue;
      const named = matches.filter((field) => field.hasAttribute("name"));
      if (named.length) {
        matches.filter((field) => !field.hasAttribute("name")).forEach((field) => field.remove());
        const keep = named[0];
        named.slice(1).forEach((field) => field.remove());
      } else {
        matches.slice(1).forEach((field) => field.remove());
      }
    }
  }

  function applyModulePermissions() {
    const isSuper = typeof window.isSuperAdmin === "function" && window.isSuperAdmin();
    for (const [name, permission] of Object.entries(MODULE_PERMISSIONS)) {
      const allowed = isSuper || (typeof window.hasAdminPermission === "function" && window.hasAdminPermission(permission));
      const section = container()?.querySelector("#" + name);
      const link = document.querySelector('.admin-shortcuts a[href="#' + name + '"]');
      if (section) section.hidden = !allowed;
      if (link) link.hidden = !allowed;
    }
  }

  function loadAll() {
    if (loadAllPromise) return loadAllPromise;
    loadAllPromise = (async () => {
      const host = container();
      if (!host) return;
      for (const name of MODULES) await loadOne(name);
      dedupeAnswerVolumeFields();
      if (window.getAdminSession?.() && typeof window.loadAdmin === "function") {
        await window.loadAdmin();
      }
      applyModulePermissions();
    })().finally(() => {
      loadAllPromise = null;
    });
    return loadAllPromise;
  }

  function denyAccess() {
    localStorage.removeItem("qss_admin_session");
    window.adminSession = null;
    document.body.classList.remove("is-admin");
    window.location.replace("/admin_panel.html");
  }

  async function init() {
    const session = window.getAdminSession?.() || window.adminSession;
    if (!session) return;
    const role = session.user?.app_metadata?.role;
    if (role !== "admin" && role !== "super_admin") {
      denyAccess();
      return;
    }
    if (typeof window.api !== "function") return;

    let access;
    try {
      access = await window.api("rpc/qss_my_admin_permissions", "POST", "", {});
    } catch (error) {
      console.warn("Admin access check failed:", error);
      return;
    }
    if (!access || access.is_active !== true) {
      denyAccess();
      return;
    }
    await loadAll();
  }

  window.qssAdminLoader = { loadOne, loadAll, applyModulePermissions, dedupeAnswerVolumeFields };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(init, 300));
  } else {
    setTimeout(init, 300);
  }

  window.addEventListener("qss-admin-login-success", () => setTimeout(init, 200));
})();