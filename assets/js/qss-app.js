/* ============================================================
   QSS — Question Solve Site
   Main application script (qss-app.js)
   v20261230-final1
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Config ---------- */
  const SUPABASE_URL = window.QSS_SUPABASE_URL || "https://kyioyzhzcpbjsuohuvxi.supabase.co";
  const SUPABASE_ANON_KEY = window.QSS_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt5aW95emh6Y3BianN1b2h1dnhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxMTA2ODAsImV4cCI6MjExMzY4NjY4MH0.egoxtK6V50w6Lia6piKFot-V51Vt5HwzSvfyyYq15pQ";
  window.SUPABASE_URL = SUPABASE_URL;
  window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

  /* ---------- Accessible placeholder-only form fields ---------- */
  function polishFormFields(root = document) {
    root.querySelectorAll('input, select, textarea').forEach((field) => {
      if (field.closest('#manage-invoices, .invoice-editor, .invoice-form, [data-invoice-form]')) return;
      if (field.type === 'hidden' || field.type === 'submit' || field.type === 'button' ||
          field.type === 'checkbox' || field.type === 'radio' || field.type === 'file') return;
      field.classList.add('qss-field-polished');
      let label = field.labels && field.labels.length ? field.labels[0] : null;
      if (!label) {
        const wrap = field.closest('.form-group, .field, .form-row');
        label = wrap && wrap.querySelector('label');
      }
      const labelText = label ? label.textContent.replace(/[*:：]/g, '').replace(/\\s+/g, ' ').trim() : '';
      if (!field.getAttribute('placeholder') && labelText) {
        field.setAttribute('placeholder', labelText);
      }
      if (!field.getAttribute('aria-label') && labelText) field.setAttribute('aria-label', labelText);
      if (label && label.control === field) label.classList.add('qss-field-label');
    });
  }
  // Display all Bengali and Arabic-Indic numerals as English digits across QSS pages.
  const qssEnglishDigits = (value) => String(value ?? "").replace(/[০-৯٠-٩۰-۹]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code >= 0x09E6 && code <= 0x09EF ? code - 0x09E6 :
      code >= 0x0660 && code <= 0x0669 ? code - 0x0660 : code - 0x06F0);
  });
  function normalizeQssEnglishDigits(root) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    textNodes.forEach((node) => {
      if (!node.parentElement || /^(SCRIPT|STYLE|TEXTAREA)$/i.test(node.parentElement.tagName)) return;
      const normalized = qssEnglishDigits(node.nodeValue);
      if (normalized !== node.nodeValue) node.nodeValue = normalized;
    });
    if (root.nodeType === 1) {
      const elements = [root, ...root.querySelectorAll("*")];
      elements.forEach((el) => {
        ["placeholder", "title", "aria-label"].forEach((attr) => {
          if (el.hasAttribute(attr)) {
            const value = qssEnglishDigits(el.getAttribute(attr));
            if (value !== el.getAttribute(attr)) el.setAttribute(attr, value);
          }
        });
        if (el.matches("input:not([type=date]):not([type=time]):not([type=datetime-local]),button,textarea")) {
          const value = qssEnglishDigits(el.value);
          if (value !== el.value) el.value = value;
        }
      });
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    polishFormFields();
    normalizeQssEnglishDigits(document.body);
    document.addEventListener("input", (event) => {
      const el = event.target;
      if (el && el.matches && el.matches("input:not([type=date]):not([type=time]):not([type=datetime-local]),textarea")) {
        const normalized = qssEnglishDigits(el.value);
        if (normalized !== el.value) {
          const start = el.selectionStart, end = el.selectionEnd;
          el.value = normalized;
          if (typeof start === "number" && typeof end === "number") el.setSelectionRange(start, end);
        }
      }
    }, true);
    const observer = new MutationObserver((records) => {
      records.forEach((record) => {
        if (record.type === "characterData") {
          const node = record.target;
          if (node.parentElement && !/^(SCRIPT|STYLE|TEXTAREA)$/i.test(node.parentElement.tagName)) {
            const normalized = qssEnglishDigits(node.nodeValue);
            if (normalized !== node.nodeValue) node.nodeValue = normalized;
          }
        }
        record.addedNodes.forEach((node) => {
          if (node.nodeType === 1) {
            polishFormFields(node);
            normalizeQssEnglishDigits(node);
          } else if (node.nodeType === 3 && node.parentElement &&
              !/^(SCRIPT|STYLE|TEXTAREA)$/i.test(node.parentElement.tagName)) {
            const normalized = qssEnglishDigits(node.nodeValue);
            if (normalized !== node.nodeValue) node.nodeValue = normalized;
          }
        });
      });
    });
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
  });

  /* ---------- Small helpers ---------- */
  const $ = (id) => document.getElementById(id);
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  window.$ = window.$ || $;
  window.esc = window.esc || esc;
  window.SUPABASE_URL = SUPABASE_URL;
  window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

  /* ---------- Cache ---------- */
  const cache = {
    users: [],
    questions: [],
    books: [],
    categories: [],
    marhala: [],
    settings: [],
    orders: [],
    payments: [],
    promo_codes: [],
    qss_practice_questions: [],
    qss_support_tickets: [],
    qss_library_resources: [],
    qss_notifications: [],
    qss_homepage_content: [],
    qss_audit_logs: [],
    qss_admin_accounts: [],
    qss_download_logs: [],
    qss_invoices: [],
    qss_invoice_profiles: [],
    qss_order_status_history: [],
    paper_boards: [],
    paper_classes: [],
    paper_subjects: [],
    qss_past_papers: [],
    qss_paper_purchases: [],
    qss_paper_volumes: [],
    qss_paper_volume_items: [],
    qss_answer_volumes: [],
    qss_answer_volume_items: [],
    qss_volume_purchases: [],
    answer_submissions: [],
    answer_submission_items: [],
    answer_marketplace_listings: [],
    answer_purchase_requests: [],
    answer_seller_earnings: [],
    question_paper_orders: [],
    qss_member_demands: [],
  };
  // Keep every dynamically loaded admin module on the exact cache object populated by loadAdmin().
  window.cache = cache;

  /* ---------- Admin config table ---------- */
  const cfg = window.cfg || {};
  window.cfg = cfg;

  /* ---------- Auth state ---------- */
  let memberSession = null;
  let adminSession = null;
  window.getMemberSession = () => memberSession;
  window.getAdminSession = () => adminSession;
  Object.defineProperty(window, "adminSession", {
    configurable: true,
    get: () => adminSession,
    set: (value) => { adminSession = value || null; },
  });

  function token() {
    if (adminSession && adminSession.access_token) return adminSession.access_token;
    if (memberSession && memberSession.access_token) return memberSession.access_token;
    return SUPABASE_ANON_KEY;
  }
  window.token = token;

  // Supabase rotates refresh tokens. Share one in-flight refresh across concurrent
  // requests so parallel 401 responses cannot race the same one-time refresh token.
  let adminRefreshPromise = null;
  let memberRefreshPromise = null;

  async function refreshAdminSession() {
    if (adminRefreshPromise) return adminRefreshPromise;
    const refreshToken = adminSession?.refresh_token;
    if (!refreshToken) return false;
    adminRefreshPromise = (async () => {
      try {
        const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!r.ok) return false;
        const data = await r.json();
        if (!data.access_token || !data.refresh_token || !data.user) return false;
        // Do not overwrite a newer session created by a fresh login in another flow.
        if (!adminSession || adminSession.refresh_token !== refreshToken) return false;
        adminSession = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          user: data.user,
        };
        localStorage.setItem("qss_admin_session", JSON.stringify(adminSession));
        return true;
      } catch (e) { console.warn("QSS admin session refresh failed:", e); return false; }
      finally { adminRefreshPromise = null; }
    })();
    return adminRefreshPromise;
  }
  window.refreshAdminSession = refreshAdminSession;

  async function refreshMemberSession() {
    if (memberRefreshPromise) return memberRefreshPromise;
    const refreshToken = memberSession?.refresh_token;
    if (!refreshToken) return false;
    memberRefreshPromise = (async () => {
      try {
        const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!r.ok) return false;
        const data = await r.json();
        if (!data.access_token || !data.refresh_token || !data.user) return false;
        if (!memberSession || memberSession.refresh_token !== refreshToken) return false;
        memberSession = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          user: data.user,
        };
        localStorage.setItem("qss_member_session", JSON.stringify(memberSession));
        return true;
      } catch (e) { console.warn("QSS member session refresh failed:", e); return false; }
      finally { memberRefreshPromise = null; }
    })();
    return memberRefreshPromise;
  }
  window.refreshMemberSession = refreshMemberSession;

  /* ---------- API helper ---------- */
  async function api(table, method = "GET", query = "", body = null, useAdmin = true) {
    const base = SUPABASE_URL + "/rest/v1/" + table;
    const url = base + (query ? "?" + query : "");
    const bearer = useAdmin
      ? (adminSession?.access_token || token())
      : (memberSession?.access_token || SUPABASE_ANON_KEY);
    const headers = {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + bearer,
      "Content-Type": "application/json",
    };
    if (method === "POST" || method === "PATCH") {
      headers["Prefer"] = method === "POST" ? "return=representation" : "return=representation";
    }
    const opts = { method, headers };
    if (body !== null && method !== "GET" && method !== "DELETE") {
      opts.body = JSON.stringify(body);
    }
    let r = await fetch(url, opts);
    if (r.status === 401) {
      let refreshed = false;
      if (useAdmin && adminSession?.access_token) {
        // Another parallel request may already have refreshed this session.
        refreshed = headers.Authorization !== "Bearer " + adminSession.access_token
          ? true
          : await refreshAdminSession();
      } else if (memberSession?.access_token) {
        refreshed = headers.Authorization !== "Bearer " + memberSession.access_token
          ? true
          : await refreshMemberSession();
      }
      if (refreshed) {
        headers.Authorization = "Bearer " + (useAdmin && adminSession ? adminSession.access_token : memberSession.access_token);
        r = await fetch(url, opts);
      }
    }
    if (!r.ok) {
      const text = await r.text();
      throw new Error(`API ${method} ${table} failed (${r.status}): ${text.slice(0, 300)}`);
    }
    if (method === "DELETE") return null;
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  }
  window.api = api;

  /* ---------- Admin perms ---------- */
  const ALL_ADMIN_PERMS = [
    "users", "questions", "books", "paper_boards", "paper_classes", "paper_subjects",
    "answer_submissions", "answer_sales", "past_papers", "question_volumes", "answer_volumes",
    "paper_orders", "invoices", "paper_payments", "orders", "payments", "categories",
    "promo", "homepage", "settings", "practice", "notifications", "audit", "support",
    "library", "reports", "admins", "member_demands", "earnings",
  ];
  window.ALL_ADMIN_PERMS = ALL_ADMIN_PERMS;

  function currentAdminAccount() {
    if (!adminSession || !adminSession.user) return null;
    const id = adminSession.user.id;
    return (cache.qss_admin_accounts || []).find((a) => a.user_id === id) || null;
  }
  function isSuperAdmin() {
    if (!adminSession) return false;
    const acc = currentAdminAccount();
    if (acc && acc.is_super_admin === true) return true;
    const meta = adminSession.user.app_metadata || {};
    if (meta.role === "super_admin" || meta.qss_super_admin === true) return true;
    return false;
  }
  function hasAdminPermission(perm) {
    if (!adminSession) return false;
    if (isSuperAdmin()) return true;
    const acc = currentAdminAccount();
    if (!acc) return false;
    const perms = acc.permissions || {};
    if (Array.isArray(perms)) return perms.includes(perm) || perms.includes("*");
    if (typeof perms === "object") {
      if (perms[perm] === true || perms[perm] === "true") return true;
      const aliases = {
        users: "members", paper_boards: "boards", paper_classes: "classes",
        paper_subjects: "subjects", answer_submissions: "submissions",
        answer_sales: "sales", promo: "promo_codes", audit: "audit_logs",
        library: "digital_library", member_demands: "sales"
      };
      if (aliases[perm] && (perms[aliases[perm]] === true || perms[aliases[perm]] === "true")) return true;
      if (["question_volumes", "answer_volumes"].includes(perm) &&
          !("question_volumes" in perms) && !("answer_volumes" in perms) &&
          (perms.past_papers === true || perms.past_papers === "true")) return true;
    }
    return false;
  }
  window.isSuperAdmin = isSuperAdmin;
  window.hasAdminPermission = hasAdminPermission;

  function qssMemberCode(userId) {
    if (!userId) return "—";
    const u = (cache.users || []).find((x) => x.user_id === userId);
    return (u && (u.member_code || u.code)) || "—";
  }
  window.qssMemberCode = qssMemberCode;

  /* ---------- Utility helpers ---------- */
  function qssNormalizeSearch(s) {
    return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
  }
  window.qssNormalizeSearch = qssNormalizeSearch;

  function qssExportCsv(filename, rows, columns) {
    if (!rows || !rows.length) { alert("এক্সপোর্ট করার কোনো ডেটা নেই।"); return; }
    const cols = columns || Object.keys(rows[0]);
    const csvEsc = (v) => {
      const s = String(v == null ? "" : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const csv = "\uFEFF" + [cols.join(",")].concat(rows.map((r) => cols.map((c) => csvEsc(r[c])).join(","))).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  }
  window.qssExportCsv = qssExportCsv;

  function showNotice(msg) {
    if (!msg) return;
    try { alert(msg); } catch (e) { console.log(msg); }
  }
  window.showNotice = showNotice;

  function qssCleanAnswerHtml(html) {
    if (!html) return "";
    const tmp = document.createElement("div");
    tmp.innerHTML = String(html);
    tmp.querySelectorAll("script,style,iframe,object,embed,link,meta").forEach((n) => n.remove());
    tmp.querySelectorAll("*").forEach((el) => {
      Array.from(el.attributes).forEach((attr) => {
        if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        if (/javascript:/i.test(attr.value)) el.removeAttribute(attr.name);
      });
    });
    return tmp.innerHTML;
  }
  window.qssCleanAnswerHtml = qssCleanAnswerHtml;

  function qssMoneyInWords(amount) {
    return Number(amount || 0).toLocaleString("en-US") + " টাকা";
  }
  window.qssMoneyInWords = qssMoneyInWords;

  /* ---------- Generic table renderer for cfg-based modules ---------- */
  function renderTable(key, rows) {
    const host = $("table-" + key);
    if (!host) return;
    const conf = cfg[key];
    if (!conf) { host.innerHTML = '<div class="empty">কনফিগারেশন নেই।</div>'; return; }
    const fields = conf.fields || [];
    const list = rows || [];
    if (!list.length) { host.innerHTML = '<div class="empty">কোনো রেকর্ড নেই।</div>'; return; }
    const head = fields.map((f) => '<th>' + esc(f[1]) + '</th>').join("") + '<th>কার্যক্রম</th>';
    const body = list.map((row) => {
      const cells = fields.map((f) => {
        const k = f[0]; const t = f[2]; const v = row[k];
        if (t === "checkbox") return '<td>' + (v ? "✓" : "—") + '</td>';
        return '<td>' + esc(v == null ? "—" : v) + '</td>';
      }).join("");
      const pk = row[conf.key];
      return '<tr data-row="' + esc(pk) + '">' + cells +
        '<td><button class="btn btn-soft btn-small" data-edit="' + esc(key) + '" data-id="' + esc(pk) + '">সম্পাদনা</button> ' +
        '<button class="btn btn-danger btn-small" data-del="' + esc(key) + '" data-id="' + esc(pk) + '">মুছুন</button></td></tr>';
    }).join("");
    host.innerHTML = '<div class="table-wrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  window.renderTable = renderTable;

  /* ---------- Table cache map ---------- */
  const TABLE_MAP = {
    users: "users",
    questions: "questions",
    books: "books",
    categories: "categories",
    marhala: "marhala",
    settings: "settings",
    orders: "orders",
    payments: "payments",
    promo_codes: "promo_codes",
    paper_boards: "paper_boards",
    paper_classes: "paper_classes",
    paper_subjects: "paper_subjects",
  };

  /* ---------- Load admin data ---------- */
  let adminLoadPromise = null;
  async function loadAdmin() {
    if (!adminSession) return;
    if (adminLoadPromise) return adminLoadPromise;

    adminLoadPromise = (async () => {
      const loadErrors = [];
      const safe = async (table, query, fallbackCacheKey = table) => {
        try {
          const rows = await api(table, "GET", query || "select=*");
          return Array.isArray(rows) ? rows : (rows == null ? [] : [rows]);
        } catch (error) {
          loadErrors.push({ table, message: error?.message || String(error) });
          console.warn("QSS admin data load failed:", table, error);
          // A temporary API/RLS/network failure must not erase already loaded dropdown data.
          const previousRows = cache[fallbackCacheKey];
          return Array.isArray(previousRows) ? previousRows : [];
        }
      };
      const [
        users, questions, books, categories, marhala, settings, orders, payments,
        promo, practice, support, library, notifications, homepage, audit,
        adminRows, downloads, invoices, invoiceProfiles, orderHistory,
        boards, classes, subjects, pastPapers, paperPurchases, paperVolumes,
        paperVolumeItems, answerVolumes, answerVolumeItems, volumePurchases,
        answerSubmissions, answerItems, listings, purchaseReqs, earnings,
        paperOrders, memberDemands
      ] = await Promise.all([
        safe("users"), safe("questions"), safe("books"), safe("categories"), safe("marhala"),
        safe("settings"), safe("orders"), safe("payments"), safe("promo_codes"),
        safe("qss_practice_questions"), safe("qss_support_tickets"), safe("qss_library_resources"),
        safe("qss_notifications"), safe("qss_homepage_content"), safe("qss_audit_logs"),
        Promise.resolve([]), // Admin account details are intentionally retrieved only through the secure RPC.
        safe("qss_download_logs", "select=*&order=created_at.desc&limit=100"),
        safe("qss_invoices", "select=*&order=created_at.desc"), safe("users", "select=user_id,name,member_code,code,mobile,email", "qss_invoice_profiles"),
        safe("qss_order_status_history", "select=*&order=created_at.desc&limit=500"),
        safe("paper_boards", "select=*&order=sort_order.asc"), safe("paper_classes", "select=*&order=sort_order.asc"),
        safe("paper_subjects", "select=*&order=subject_name.asc"),
        safe("qss_past_papers", "select=*&order=created_at.desc"), safe("qss_paper_purchases", "select=*&order=created_at.desc"),
        safe("qss_paper_volumes", "select=*&order=created_at.desc"), safe("qss_paper_volume_items", "select=*"),
        Promise.resolve([]), safe("qss_answer_volume_items", "select=*"),
        safe("qss_volume_purchases", "select=*&order=created_at.desc"),
        safe("answer_submissions", "select=*&order=created_at.desc"), safe("answer_submission_items", "select=*"),
        safe("answer_marketplace_listings", "select=*&order=created_at.desc"),
        safe("answer_purchase_requests", "select=*&order=created_at.desc"),
        safe("answer_seller_earnings", "select=*&order=created_at.desc"),
        safe("question_paper_orders", "select=*&order=created_at.desc"),
        safe("qss_member_demands", "select=*&order=created_at.desc"),
      ]);

      let adminAccess = null;
      try {
        adminAccess = await api("rpc/qss_my_admin_permissions", "POST", "", {});
      } catch (error) {
        loadErrors.push({ table: "rpc/qss_my_admin_permissions", message: error?.message || String(error) });
        console.warn("QSS admin permission refresh failed:", error);
      }
      const admins = adminAccess ? [adminAccess] : [];
      Object.assign(cache, {
        users, questions, books, categories, marhala, settings, orders, payments,
        promo_codes: promo, qss_practice_questions: practice, qss_support_tickets: support,
        qss_library_resources: library, qss_notifications: notifications,
        qss_homepage_content: homepage, qss_audit_logs: audit,
        qss_admin_accounts: admins, qss_download_logs: downloads,
        qss_invoices: invoices, qss_invoice_profiles: invoiceProfiles,
        qss_order_status_history: orderHistory,
        paper_boards: boards, paper_classes: classes, paper_subjects: subjects,
        qss_past_papers: pastPapers, qss_paper_purchases: paperPurchases,
        qss_paper_volumes: paperVolumes, qss_paper_volume_items: paperVolumeItems,
        // Answer and question volumes share qss_paper_volumes; derive this view instead of replacing it with an empty placeholder.
        qss_answer_volumes: paperVolumes.filter((volume) => volume.volume_type === "answer"),
        qss_answer_volume_items: answerVolumeItems,
        qss_volume_purchases: volumePurchases,
        answer_submissions: answerSubmissions, answer_submission_items: answerItems,
        answer_marketplace_listings: listings, answer_purchase_requests: purchaseReqs,
        answer_seller_earnings: earnings, question_paper_orders: paperOrders,
        qss_member_demands: memberDemands,
      });

      const renderErrors = [];
      Object.keys(window).forEach((key) => {
        if (/^renderAdmin|^renderUser|^renderPaper|^loadPaper/.test(key) && typeof window[key] === "function") {
          try { window[key](); }
          catch (error) {
            renderErrors.push(key);
            console.warn("QSS admin render failed:", key, error);
          }
        }
      });

      // Generic cfg-driven modules (boards, classes, subjects, books, orders, etc.)
      // must be rendered explicitly after all module scripts have registered their configs.
      Object.keys(cfg).forEach((key) => {
        const host = $("table-" + key);
        if (!host) return;
        try {
          const tableName = TABLE_MAP[key] || key;
          renderTable(key, Array.isArray(cache[tableName]) ? cache[tableName] : []);
        } catch (error) {
          renderErrors.push("table-" + key);
          console.warn("QSS generic table render failed:", key, error);
        }
      });

      // Refresh dependent dropdowns after the source datasets have been loaded.
      try { window.renderAdminPastPapers?.(); } catch (error) { renderErrors.push("past-papers-options"); console.warn(error); }
      try { window.renderAdminQuestionVolumeOptions?.(); } catch (error) { renderErrors.push("question-volume-options"); console.warn(error); }
      try { window.renderAdminAnswerUploadOptions?.(); } catch (error) { renderErrors.push("answer-volume-options"); console.warn(error); }

      renderStats();
      document.querySelectorAll("[data-super-admin-only]").forEach((element) => {
        element.hidden = !isSuperAdmin();
      });

      const syncStatus = $("sync-status");
      if (syncStatus) {
        if (loadErrors.length || renderErrors.length) {
          const failedTables = [...new Set(loadErrors.map((item) => item.table))];
          syncStatus.textContent =
            "ডাটা আংশিক লোড হয়েছে। ব্যর্থ ডাটা: " +
            (failedTables.length ? failedTables.join(", ") : "রেন্ডারিং") +
            (renderErrors.length ? "। রেন্ডার সমস্যা: " + renderErrors.join(", ") : "") +
            "। বিস্তারিত জানতে ব্রাউজার কনসোল দেখুন।";
          syncStatus.classList.add("error");
          syncStatus.classList.remove("success");
        } else {
          syncStatus.textContent = "ডাটাবেজের তথ্য সফলভাবে লোড ও প্রদর্শন করা হয়েছে।";
          syncStatus.classList.add("success");
          syncStatus.classList.remove("error");
        }
      }

      window.qssAdminLoadDiagnostics = {
        loadedAt: new Date().toISOString(),
        failedTables: loadErrors.map((item) => ({ table: item.table, message: item.message })),
        renderErrors,
        counts: {
          users: users.length, questions: questions.length, books: books.length,
          orders: orders.length, payments: payments.length, boards: boards.length,
          classes: classes.length, subjects: subjects.length,
          pastPapers: pastPapers.length, paperVolumes: paperVolumes.length,
          answerSubmissions: answerSubmissions.length, supportTickets: support.length,
        },
      };
    })();

    try {
      return await adminLoadPromise;
    } finally {
      adminLoadPromise = null;
    }
  }
  window.loadAdmin = loadAdmin;

  // Dashboard refresh action: reload database-backed data and re-apply module access.
  $("refresh")?.addEventListener("click", async () => {
    const button = $("refresh");
    if (!button || button.dataset.loading === "true") return;
    const originalLabel = button.textContent;
    button.dataset.loading = "true";
    button.disabled = true;
    button.textContent = "লোড হচ্ছে...";
    try {
      await loadAdmin();
      window.qssAdminLoader?.applyModulePermissions?.();
    } catch (error) {
      console.error("QSS dashboard refresh failed:", error);
      const status = $("sync-status");
      if (status) {
        status.textContent = "ড্যাশবোর্ড রিফ্রেশ ব্যর্থ: " + (error?.message || "অজানা সমস্যা");
        status.classList.add("error");
      }
    } finally {
      button.disabled = false;
      button.dataset.loading = "false";
      button.textContent = originalLabel;
    }
  });

  /* ---------- Admin stats ---------- */
  function renderStats() {
    const stats = $("stats");
    if (!stats) return;
    const items = [
      ["সদস্য", cache.users.length],
      // Question papers are stored in qss_past_papers, not the public Q&A questions table.
      ["প্রশ্নপত্র", cache.qss_past_papers.length],
      ["বই", cache.books.length],
      ["অর্ডার", cache.orders.length + cache.question_paper_orders.length],
      ["উত্তরপত্র", cache.answer_submissions.length],
    ];
    stats.innerHTML = '<div class="admin-stats-table-wrap"><table class="admin-stats-table" aria-label="ড্যাশবোর্ডের পরিসংখ্যান"><thead><tr>' +
      items.map(([l]) => '<th scope="col">' + l + '</th>').join("") +
      '</tr></thead><tbody><tr>' +
      items.map(([, n]) => '<td><strong>' + Number(n).toLocaleString("en-US") + '</strong></td>').join("") +
      '</tr></tbody></table></div>';
  }

  /* ---------- Generic add/edit/delete (cfg) ---------- */
  document.addEventListener("click", async (e) => {
    const addBtn = e.target.closest("[data-add]");
    if (addBtn) {
      const key = addBtn.dataset.add;
      openEditorModal(key, null);
      return;
    }
    const editBtn = e.target.closest("[data-edit]");
    if (editBtn) {
      const key = editBtn.dataset.edit, id = editBtn.dataset.id;
      const row = (cache[TABLE_MAP[key] || key] || []).find((r) => String(r[cfg[key].key]) === String(id));
      openEditorModal(key, row);
      return;
    }
    const delBtn = e.target.closest("[data-del]");
    if (delBtn) {
      const key = delBtn.dataset.del, id = delBtn.dataset.id;
      if (!confirm("এই রেকর্ডটি মুছে ফেলবেন?")) return;
      try {
        await api(key, "DELETE", cfg[key].key + "=eq." + encodeURIComponent(id));
        await loadAdmin();
      } catch (err) { alert(err.message); }
    }
  });

  function openEditorModal(key, row) {
    const conf = cfg[key]; if (!conf) return;
    const modal = $("editor-modal"); if (!modal) return;
    $("editor-title").textContent = row ? "সম্পাদনা: " + conf.title : "নতুন: " + conf.title;
    const fieldsEl = $("editor-fields");
    fieldsEl.innerHTML = conf.fields.map((f) => {
      const [k, label, type, , opts] = f;
      const val = row ? row[k] : "";
      if (type === "checkbox") {
        return '<label class="check-row"><input type="checkbox" name="' + k + '" ' + (val ? "checked" : "") + '> ' + esc(label) + '</label>';
      }
      if (type === "select") {
        return '<div class="field"><label>' + esc(label) + '</label><select name="' + k + '">' +
          (opts || []).map((o) => '<option value="' + esc(o) + '" ' + (String(val) === String(o) ? "selected" : "") + '>' + esc(o) + '</option>').join("") +
          '</select></div>';
      }
      if (type === "textarea") {
        return '<div class="field"><label>' + esc(label) + '</label><textarea name="' + k + '">' + esc(val) + '</textarea></div>';
      }
      return '<div class="field"><label>' + esc(label) + '</label><input name="' + k + '" type="' + (type || "text") + '" value="' + esc(val) + '"></div>';
    }).join("");
    modal.dataset.editKey = key;
    modal.dataset.editId = row ? row[conf.key] : "";
    modal.classList.add("open");
  }

  $("editor-close")?.addEventListener("click", () => $("editor-modal")?.classList.remove("open"));
  $("editor-cancel")?.addEventListener("click", () => $("editor-modal")?.classList.remove("open"));
  $("editor-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const modal = $("editor-modal");
    const key = modal.dataset.editKey, id = modal.dataset.editId;
    const conf = cfg[key];
    const body = {};
    conf.fields.forEach((f) => {
      const el = e.target.elements[f[0]]; if (!el) return;
      if (f[2] === "checkbox") body[f[0]] = el.checked;
      else if (f[2] === "number") body[f[0]] = el.value === "" ? null : Number(el.value);
      else body[f[0]] = el.value === "" ? null : el.value;
    });
    try {
      if (id) await api(key, "PATCH", conf.key + "=eq." + encodeURIComponent(id), body);
      else await api(key, "POST", "", body);
      modal.classList.remove("open");
      await loadAdmin();
    } catch (err) { alert(err.message); }
  });

  // CSV export control for the order management module.
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#orders-csv")) return;
    qssExportCsv("qss-orders.csv", cache.orders || [], [
      "order_id", "user_id", "book_id", "order_date", "payment_status",
      "payment_method", "transaction_id", "amount", "discount_amount",
      "final_amount", "delivery_status", "display_order_no"
    ]);
  });

  /* ---------- Password toggles ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-toggle-password]");
    if (!b) return;
    const inp = $(b.dataset.togglePassword);
    if (!inp) return;
    inp.type = inp.type === "password" ? "text" : "password";
    b.textContent = inp.type === "password" ? "👁" : "🙈";
  });

  /* ---------- Theme toggle ---------- */
  $("theme-toggle")?.addEventListener("click", () => {
    document.body.classList.toggle("dark");
    localStorage.setItem("qss_theme", document.body.classList.contains("dark") ? "dark" : "light");
  });
  if (localStorage.getItem("qss_theme") === "dark") document.body.classList.add("dark");

  /* ---------- Sidebar toggle ---------- */
  document.querySelectorAll("[data-sidebar-toggle]").forEach((b) =>
    b.addEventListener("click", () => {
      const sb = $("qss-home-sidebar"); if (sb) sb.classList.toggle("open");
      b.setAttribute("aria-expanded", sb?.classList.contains("open") ? "true" : "false");
    })
  );


  /* ---------- Writer registration: conditional fields and live subject locks ---------- */
  const writerReg = {
    classes: [], subjects: [], locks: [], loaded: false, secondVisible: false
  };
  const writerRegHeaders = { apikey: SUPABASE_ANON_KEY };
  async function writerRows(path) {
    const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, { headers: writerRegHeaders });
    if (!response.ok) throw new Error("লেখক আবেদন তালিকা লোড করা যায়নি।");
    return response.json();
  }
  async function loadWriterRegData() {
    if (writerReg.loaded) return;
    const [classes, subjects, locks] = await Promise.all([
      writerRows("paper_classes?select=board_name,madrasa_gender,class_name,is_active,sort_order&is_active=eq.true&order=sort_order.asc"),
      fetch(SUPABASE_URL + "/rest/v1/rpc/qss_public_writer_subject_catalog", {
        method:"POST", headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json"}, body:"{}"
      }).then(async r=>{if(!r.ok)throw new Error("কিতাবের তালিকা লোড করা যায়নি।");return r.json();}),
      fetch(SUPABASE_URL + "/rest/v1/rpc/qss_public_writer_subject_locks", {
        method:"POST", headers:{apikey:SUPABASE_ANON_KEY,"Content-Type":"application/json"}, body:"{}"
      }).then(r=>r.ok?r.json():[])
    ]);
    writerReg.classes=classes; writerReg.subjects=subjects; writerReg.locks=Array.isArray(locks)?locks:[];
    writerReg.loaded=true;
  }
  function writerSetOptions(select, rows, valueOf, labelOf, placeholder) {
    select.innerHTML='<option value="">'+placeholder+'</option>'+rows.map(row=>'<option value="'+String(valueOf(row)).replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">'+String(labelOf(row)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</option>').join("");
    select.disabled=!rows.length;
  }
  function writerSetupStudentProfile() {
    const gender=$("reg-writer-student-gender"), board=$("reg-writer-student-board"), cls=$("reg-writer-student-class");
    if(!gender||!board||!cls||gender.dataset.bound)return;
    gender.dataset.bound="1";
    gender.addEventListener("change",()=>{
      const rows=writerReg.classes.filter(x=>x.madrasa_gender===gender.value);
      const boards=[...new Set(rows.map(x=>x.board_name))].sort((a,b)=>a.localeCompare(b,"bn"));
      writerSetOptions(board,boards,x=>x,x=>x,"বোর্ড নির্বাচন করুন");
      writerSetOptions(cls,[] ,x=>x,x=>x,"প্রথমে বোর্ড নির্বাচন করুন");
    });
    board.addEventListener("change",()=>{
      const rows=writerReg.classes.filter(x=>x.madrasa_gender===gender.value&&x.board_name===board.value);
      const names=[...new Set(rows.map(x=>x.class_name))];
      writerSetOptions(cls,names,x=>x,x=>x,"শ্রেণী নির্বাচন করুন");
    });
  }
  function writerSetupSubjectCard(card) {
    if(!card||card.dataset.bound)return;card.dataset.bound="1";
    const gender=card.querySelector("[data-writer-gender]"),board=card.querySelector("[data-writer-board]"),
      cls=card.querySelector("[data-writer-class]"),subject=card.querySelector("[data-writer-subject]"),
      language=card.querySelector("[data-writer-language]"),hint=card.querySelector(".qss-writer-lock-hint");
    const reset=(el,placeholder)=>{el.innerHTML='<option value="">'+placeholder+'</option>';el.disabled=true;};
    gender.addEventListener("change",()=>{
      const rows=writerReg.classes.filter(x=>x.madrasa_gender===gender.value);
      const names=[...new Set(rows.map(x=>x.board_name))].sort((a,b)=>a.localeCompare(b,"bn"));
      writerSetOptions(board,names,x=>x,x=>x,"বোর্ড নির্বাচন করুন");
      reset(cls,"প্রথমে বোর্ড নির্বাচন করুন");reset(subject,"প্রথমে শ্রেণী নির্বাচন করুন");hint.textContent="";
    });
    board.addEventListener("change",()=>{
      const rows=writerReg.classes.filter(x=>x.madrasa_gender===gender.value&&x.board_name===board.value);
      const names=[...new Set(rows.map(x=>x.class_name))];
      writerSetOptions(cls,names,x=>x,x=>x,"শ্রেণী নির্বাচন করুন");
      reset(subject,"প্রথমে শ্রেণী নির্বাচন করুন");hint.textContent="";
    });
    cls.addEventListener("change",()=>{
      const rows=writerReg.subjects.filter(x=>x.madrasa_gender===gender.value&&x.board===board.value&&x.class_name===cls.value);
      const locks=writerReg.locks;
      subject.innerHTML='<option value="">কিতাব নির্বাচন করুন</option>';
      rows.forEach(x=>{
        const lock=locks.find(l=>l.madrasa_gender===x.madrasa_gender&&l.board_name===x.board&&l.class_name===x.class_name&&l.subject_id===x.subject_id);
        const opt=document.createElement("option");opt.value=x.subject_id;
        opt.textContent=x.subject_name+(lock?" — কাজ চলমান ("+lock.writer_name+(lock.writer_code_suffix?" • আইডি …"+lock.writer_code_suffix:"")+")":"");
        if(lock){opt.disabled=true;opt.dataset.locked="1";}
        subject.appendChild(opt);
      });
      subject.disabled=!rows.length;
      hint.textContent=rows.some(x=>locks.some(l=>l.subject_id===x.subject_id&&l.madrasa_gender===x.madrasa_gender&&l.board_name===x.board&&l.class_name===x.class_name))
        ?"লক করা বিষয় নির্বাচন করা যাবে না। অন্য বিষয় নির্বাচন করুন.":"";
    });
    subject.addEventListener("change",()=>{
      const selected=subject.selectedOptions[0];
      if(selected?.dataset.locked){subject.value="";hint.textContent="এই বিষয়ের কাজ চলমান। আপনি অন্য একটি বিষয় নির্বাচন করতে পারবেন।";}
    });
  }
  function writerToggleProfile() {
    const type=document.querySelector('input[name="reg-writer-type"]:checked')?.value||"student";
    ["student","teacher","other"].forEach(t=>{
      const box=$("reg-writer-"+t+"-profile");if(!box)return;
      const active=t===type;box.hidden=!active;
      box.querySelectorAll("input,select,textarea").forEach(el=>{el.disabled=!active;el.required=active&&el.dataset.optional!=="true";});
    });
  }
  function writerToggleFields() {
    const enabled=$("reg-apply-writer")?.checked===true, box=$("reg-writer-fields");
    if(!box)return;box.hidden=!enabled;
    box.querySelectorAll("input,select,textarea,button").forEach(el=>{
      if(el.id==="reg-writer-add-subject"||el.hasAttribute("data-writer-remove"))return;
      el.disabled=!enabled;
    });
    if(enabled){
      document.querySelectorAll(".qss-writer-subject-card").forEach(writerSetupSubjectCard);
      writerToggleProfile();
      loadWriterRegData().then(()=>{
        writerSetupStudentProfile();
        const studentGender=$("reg-writer-student-gender");
        if(studentGender?.value)studentGender.dispatchEvent(new Event("change"));
        document.querySelectorAll(".qss-writer-subject-card").forEach(card=>{
          const gender=card.querySelector("[data-writer-gender]");
          if(gender?.value)gender.dispatchEvent(new Event("change"));
        });
        const type=document.querySelector('input[name="reg-writer-type"]:checked');
        if(type)writerToggleProfile();
      }).catch(err=>{$("register-status").textContent=err.message;});
    }
  }
  function writerInitRegistration() {
    const toggle=$("reg-apply-writer");if(!toggle)return;
    toggle.addEventListener("change",writerToggleFields);
    document.querySelectorAll('input[name="reg-writer-type"]').forEach(el=>el.addEventListener("change",writerToggleProfile));
    $("reg-writer-add-subject")?.addEventListener("click",()=>{
      const card=$("reg-writer-subject-2");if(!card)return;
      card.hidden=false;writerReg.secondVisible=true;
      card.querySelectorAll("select").forEach(el=>el.required=true);
      $("reg-writer-add-subject").hidden=true;writerSetupSubjectCard(card);
    });
    $("reg-writer-subject-2")?.querySelector("[data-writer-remove]")?.addEventListener("click",()=>{
      const card=$("reg-writer-subject-2");card.hidden=true;writerReg.secondVisible=false;
      card.querySelectorAll("select").forEach(el=>{el.required=false;el.value="";});
      $("reg-writer-add-subject").hidden=false;
    });
  }
  writerInitRegistration();


  function buildWriterApplicationMetadata() {
    if (!$("reg-apply-writer")?.checked) return null;
    const type=document.querySelector('input[name="reg-writer-type"]:checked')?.value||"student";
    const val=id=>$(id)?.value?.trim()||"";
    const card1=$("reg-writer-subject-1"),card2=$("reg-writer-subject-2");
    const readCard=card=>{
      if(!card||card.hidden)return null;
      return {
        madrasa_gender:card.querySelector("[data-writer-gender]").value,
        board_name:card.querySelector("[data-writer-board]").value,
        class_name:card.querySelector("[data-writer-class]").value,
        subject_id:card.querySelector("[data-writer-subject]").value,
        answer_language:card.querySelector("[data-writer-language]").value
      };
    };
    const subjects=[readCard(card1),readCard(card2)].filter(Boolean);
    if(!subjects.length||subjects.some(s=>!s.madrasa_gender||!s.board_name||!s.class_name||!s.subject_id||!s.answer_language))
      throw new Error("লেখক আবেদনের অন্তত একটি বিষয়ের সব তথ্য নির্বাচন করুন।");
    if(new Set(subjects.map(s=>s.subject_id)).size!==subjects.length)throw new Error("একই বিষয় দুইবার নির্বাচন করা যাবে না।");
    const data={apply_writer:true,applicant_type:type,subjects,experience:val("reg-writer-experience"),extra_note:val("reg-writer-note")};
    if(type==="student"){
      data.student_madrasa_gender=val("reg-writer-student-gender");
      data.student_board_name=val("reg-writer-student-board");
      data.student_class_name=val("reg-writer-student-class");
      data.student_madrasa_name=val("reg-writer-student-madrasa");
      data.student_madrasa_address=val("reg-writer-student-address");
      if(!data.student_madrasa_gender||!data.student_board_name||!data.student_class_name||!data.student_madrasa_name||!data.student_madrasa_address)throw new Error("শিক্ষার্থীর পরিচয় সংক্রান্ত সব তথ্য পূরণ করুন।");
    } else if(type==="teacher"){
      data.highest_education=val("reg-writer-education");
      data.service_madrasa_name=val("reg-writer-service-madrasa");
      data.service_madrasa_address=val("reg-writer-service-address");
      if(!data.highest_education||!data.service_madrasa_name||!data.service_madrasa_address)throw new Error("শিক্ষকের পরিচয় সংক্রান্ত সব তথ্য পূরণ করুন।");
    } else {
      data.other_occupation=val("reg-writer-occupation");
      data.other_education=val("reg-writer-other-education");
      if(!data.other_occupation||!data.other_education)throw new Error("অন্যান্য পরিচয়ের তথ্য পূরণ করুন।");
    }
    return data;
  }

  /* ---------- Member registration ---------- */
  $("member-register")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("reg-name").value.trim();
    const mobile = $("reg-mobile").value.trim();
    const email = $("reg-email").value.trim().toLowerCase();
    const pw = $("reg-password").value;
    const cf = $("reg-confirm").value;
    const status = $("register-status");
    if (pw !== cf) { status.textContent = "পাসওয়ার্ড মিলছে না।"; return; }
    if (pw.length < 8) { status.textContent = "পাসওয়ার্ড কমপক্ষে ৮ অক্ষর।"; return; }
    let writerApplication;
    try { writerApplication = buildWriterApplicationMetadata(); } catch (validationError) { status.textContent = validationError.message; return; }
    status.textContent = "নিবন্ধন হচ্ছে...";
    try {
      const r = await fetch(SUPABASE_URL + "/auth/v1/signup", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pw, data: { full_name: name, mobile, qss_writer_application: writerApplication } }),
      });
      if (!r.ok) throw new Error(await r.text());
      const data = await r.json();
      if (!data.user?.id) throw new Error("নিবন্ধন সম্পন্ন হয়নি। আবার চেষ্টা করুন।");
      status.textContent = writerApplication ? "নিবন্ধন সফল। লেখক আবেদনও জমা হয়েছে; বিষয়গুলোর প্রাপ্যতা যাচাই করে এডমিন অনুমোদন দেবেন। কোনো বিষয় ইতিমধ্যে বরাদ্দ থাকলে পুনর্নির্বাচনের জন্য এডমিনের সঙ্গে যোগাযোগ করুন।" : "নিবন্ধন সফল। Admin অনুমোদনের অপেক্ষায়।";
      e.target.reset();
      writerReg.secondVisible=false;
      if ($("reg-writer-subject-2")) $("reg-writer-subject-2").hidden=true;
      if ($("reg-writer-add-subject")) $("reg-writer-add-subject").hidden=false;
      writerToggleFields();
    } catch (err) { status.textContent = "নিবন্ধন ব্যর্থ: " + err.message; }
  });

  /* ---------- Member login ---------- */
  $("member-login")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const mobile = $("member-mobile").value.trim();
    const pw = $("member-password").value;
    const status = $("member-login-status");
    status.textContent = "লগইন হচ্ছে...";
    try {
      const r = await fetch(SUPABASE_URL + "/functions/v1/member-phone-login", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ mobile, password: pw }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.access_token) throw new Error(data.error || "মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।");
      let nextMemberSession = { access_token: data.access_token, refresh_token: data.refresh_token, user: data.user };
      if (typeof window.qssVerifyLoginMfa === "function") nextMemberSession = await window.qssVerifyLoginMfa(nextMemberSession);
      memberSession = nextMemberSession;
      localStorage.setItem("qss_member_session", JSON.stringify(memberSession));
      if (typeof window.qssRecordLoginEvent === "function") await window.qssRecordLoginEvent(memberSession);
      document.body.classList.add("is-member");
      status.textContent = "লগইন সফল।";
      if (typeof window.qssOnMemberLoginSuccess === "function") window.qssOnMemberLoginSuccess();
      window.location.assign("/user_dashboard.html");
    } catch (err) { status.textContent = "লগইন ব্যর্থ: " + err.message; }
  });

  /* ---------- Password recovery ---------- */
  $("password-recovery-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("recovery-email").value.trim();
    const status = $("recovery-status");
    status.textContent = "রিসেট লিংক পাঠানো হচ্ছে...";
    try {
      const r = await fetch(SUPABASE_URL + "/auth/v1/recover", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!r.ok) throw new Error(await r.text());
      status.textContent = "ইমেইল দেখুন, রিসেট লিংক পাঠানো হয়েছে।";
    } catch (err) { status.textContent = "ব্যর্থ: " + err.message; }
  });

  $("password-update-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const p1 = $("new-password").value, p2 = $("new-password-confirm").value;
    const status = $("password-update-status");
    if (p1 !== p2) { status.textContent = "পাসওয়ার্ড মিলছে না।"; return; }
    if (p1.length < 8) { status.textContent = "পাসওয়ার্ড কমপক্ষে ৮ অক্ষর।"; return; }
    status.textContent = "আপডেট হচ্ছে...";
    try {
      const r = await fetch(SUPABASE_URL + "/auth/v1/user", {
        method: "PUT",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + token(), "Content-Type": "application/json" },
        body: JSON.stringify({ password: p1 }),
      });
      if (!r.ok) throw new Error(await r.text());
      status.textContent = "পাসওয়ার্ড পরিবর্তন হয়েছে।";
    } catch (err) { status.textContent = "ব্যর্থ: " + err.message; }
  });

  /* ---------- Member logout ---------- */
  $("member-logout")?.addEventListener("click", () => {
    memberSession = null; localStorage.removeItem("qss_member_session");
    document.body.classList.remove("is-member");
    if (typeof window.qssOnLogout === "function") window.qssOnLogout();
  });

  /* ---------- Admin login ---------- */
  $("admin-login")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = $("admin-email").value.trim();
    const pw = $("admin-password").value;
    const status = $("admin-status");
    status.textContent = "প্রবেশ করা হচ্ছে...";
    try {
      const r = await fetch(SUPABASE_URL + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pw }),
      });
      if (!r.ok) throw new Error("ইমেইল/পাসওয়ার্ড ভুল।");
      const data = await r.json();
      let nextAdminSession = { access_token: data.access_token, refresh_token: data.refresh_token, user: data.user };
      if (typeof window.qssVerifyLoginMfa === "function") nextAdminSession = await window.qssVerifyLoginMfa(nextAdminSession);
      adminSession = nextAdminSession;
      const adminAccess = await api("rpc/qss_my_admin_permissions", "POST", "", {}).catch(() => null);
      const role = data.user.app_metadata?.role;
      const allowedAdmin = ["admin", "super_admin"].includes(role) && adminAccess?.is_active === true;
      if (!allowedAdmin) {
        adminSession = null;
        localStorage.removeItem("qss_admin_session");
        throw new Error("এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই অথবা অ্যাকাউন্ট নিষ্ক্রিয়।");
      }
      localStorage.setItem("qss_admin_session", JSON.stringify(adminSession));
      if (typeof window.qssRecordLoginEvent === "function") await window.qssRecordLoginEvent(adminSession);
      document.body.classList.add("is-admin");
      status.textContent = "প্রবেশ সফল। ড্যাশবোর্ড খুলছে...";
      window.dispatchEvent(new Event("qss-admin-login-success"));
      if (typeof window.qssOnAdminLoginSuccess === "function") window.qssOnAdminLoginSuccess();
      window.location.assign(role === "admin" ? "/admin_dashboard.html" : "/super_admin_hub.html");
    } catch (err) { status.textContent = "ব্যর্থ: " + err.message; }
  });

  $("admin-logout")?.addEventListener("click", () => {
    adminSession = null; localStorage.removeItem("qss_admin_session");
    document.body.classList.remove("is-admin");
    if (typeof window.qssOnLogout === "function") window.qssOnLogout();
  });

  /* ---------- Restore sessions ---------- */
  (function restoreSessions() {
    try {
      const page = document.body.dataset.qssPage || "";
      const ms = localStorage.getItem("qss_member_session");
      if (ms) {
        memberSession = JSON.parse(ms);
        // Apply the member-only layout only on the member dashboard.
        // A saved login must never hide the public homepage or login form.
        if (page === "user-dashboard") document.body.classList.add("is-member");
      }
      const as = localStorage.getItem("qss_admin_session");
      if (as) {
        adminSession = JSON.parse(as);
        // Apply the admin-only layout only on the admin dashboard.
        if (page === "admin-dashboard" || page === "super-admin-hub") document.body.classList.add("is-admin");
      }
    } catch (e) {
      console.warn("QSS session restore failed", e);
    }
  })();

  /* ---------- Notification dropdown toggle ---------- */
  document.addEventListener("click", (e) => {
    const toggle = e.target.closest("[data-qss-notification-toggle]");
    if (!toggle) return;
    const wrap = toggle.closest(".qss-header-notifications");
    const list = wrap?.querySelector("[data-qss-header-notification-list]");
    if (!list) return;
    list.hidden = !list.hidden;
    toggle.setAttribute("aria-expanded", list.hidden ? "false" : "true");
  });

  /* ---------- PWA install button ---------- */
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredPrompt = e;
    const btn = $("pwa-install"); if (btn) btn.hidden = false;
  });
  $("pwa-install")?.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("pwa-install").hidden = true;
  });

  /* ---------- Service worker ---------- */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("SW reg failed", e));
    });
  }

  /* ---------- Public: books, library, questions, homepage content ---------- */
  async function loadPublic() {
    try {
      const [books, library, questions, homepage, marhala] = await Promise.all([
        api("books", "GET", "select=*&is_active=eq.true&order=book_name.asc", null, false).catch(() => []),
        api("qss_library_resources", "GET", "select=*&is_active=eq.true&order=created_at.desc", null, false).catch(() => []),
        api("questions", "GET", "select=*&order=created_at.desc", null, false).catch(() => []),
        api("qss_homepage_content", "GET", "select=*&order=sort_order.asc", null, false).catch(() => []),
        api("marhala", "GET", "select=marhala_id,marhala_name&order=marhala_name.asc", null, false).catch(() => []),
      ]);
      cache.books = Array.isArray(books) ? books : [];
      cache.qss_library_resources = Array.isArray(library) ? library : [];
      cache.questions = Array.isArray(questions) ? questions : [];
      cache.qss_homepage_content = Array.isArray(homepage) ? homepage : [];
      cache.marhala = Array.isArray(marhala) ? marhala : [];
      renderMarhalaOptions();
      renderPublicBooks();
      renderPublicLibrary();
      renderPublicQuestions();
      renderHomepageContent();
      renderPublicStats();
    } catch (e) {
      console.warn("loadPublic", e);
      ["public-books", "public-library-resources", "public-questions"].forEach(id => {
        const host = $(id);
        if (host && !host.innerHTML.trim()) host.innerHTML = '<div class="empty">তথ্য লোড করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।</div>';
      });
    }
  }
  window.loadPublic = loadPublic;

  function renderMarhalaOptions() {
    const rows = cache.marhala || [];
    const selects = [ $("public-marhala"), $("q-marhala") ].filter(Boolean);
    selects.forEach(select => {
      const current = select.value;
      const first = select.id === "public-marhala"
        ? '<option value="">সকল মারহালা</option>'
        : '<option value="">মারহালা নির্বাচন করুন</option>';
      select.innerHTML = first + rows.map(m =>
        '<option value="' + esc(m.marhala_id) + '">' + esc(m.marhala_name) + '</option>'
      ).join("");
      if (current && rows.some(m => String(m.marhala_id) === current)) select.value = current;
    });
  }

  function renderPublicBooks() {
    const host = $("public-books"); if (!host) return;
    const rows = cache.books || [];
    const total = $("book-total");
    if (total) total.textContent = rows.length.toLocaleString("bn-BD") + "টি বই";
    const search = ($("public-book-search")?.value || "").trim().toLocaleLowerCase();
    const marhalaId = $("public-marhala")?.value || "";
    const filtered = rows.filter(b => {
      const text = [b.book_name, b.category, b.description].filter(Boolean).join(" ").toLocaleLowerCase();
      return (!search || text.includes(search)) && (!marhalaId || String(b.marhala_id || "") === marhalaId);
    });
    host.innerHTML = filtered.length ? filtered.map(b =>
      '<article class="paper-order-card"><h4>' + esc(b.book_name) + '</h4>' +
      (b.category ? '<p class="sub">' + esc(b.category) + '</p>' : '') +
      '<p class="sub">৳' + Number(b.price || 0).toLocaleString("bn-BD") + '</p>' +
      (safePublicUrl(b.file_url) ? '<a class="btn btn-soft btn-small" href="' + esc(safePublicUrl(b.file_url)) + '" target="_blank" rel="noopener noreferrer">ডাউনলোড</a>' : '') +
      '</article>'
    ).join("") : '<div class="empty">' + (rows.length ? "আপনার অনুসন্ধানের সঙ্গে মেলে এমন বই পাওয়া যায়নি।" : "এখনো কোনো বই প্রকাশিত হয়নি।") + '</div>';
  }
  window.renderPublicBooks = renderPublicBooks;

  function renderPublicLibrary() {
    const host = $("public-library-resources"); if (!host) return;
    const rows = cache.qss_library_resources || [];
    const search = ($("library-search")?.value || "").trim().toLocaleLowerCase();
    const filtered = rows.filter(r =>
      [r.title, r.author, r.description, r.resource_type].filter(Boolean).join(" ").toLocaleLowerCase().includes(search)
    );
    host.innerHTML = filtered.length ? filtered.map(r =>
      '<article class="paper-order-card"><h4>' + esc(r.title) + '</h4>' +
      '<p class="sub">' + esc(r.author || "লেখক উল্লেখ নেই") + ' • ' + esc(r.resource_type || "রিসোর্স") + '</p>' +
      (r.description ? '<p class="sub">' + esc(r.description) + '</p>' : '') +
      (safePublicUrl(r.external_url) ? '<a class="btn btn-soft btn-small" href="' + esc(safePublicUrl(r.external_url)) + '" target="_blank" rel="noopener noreferrer">দেখুন</a>' : '') +
      '</article>'
    ).join("") : '<div class="empty">' + (rows.length ? "কোনো মিল পাওয়া যায়নি।" : "লাইব্রেরিতে এখনো কোনো রিসোর্স প্রকাশিত হয়নি।") + '</div>';
  }
  window.renderPublicLibrary = renderPublicLibrary;

  function renderPublicQuestions() {
    const host = $("public-questions"); if (!host) return;
    const rows = (cache.questions || []).filter(q => String(q.status || "").toLowerCase() === "answered" && String(q.answer || "").trim());
    const cnt = $("answer-count");
    if (cnt) cnt.textContent = rows.length.toLocaleString("bn-BD") + "টি";
    host.innerHTML = rows.length ? rows.slice(0, 30).map(q =>
      '<article class="question"><h3>' + esc(q.question) + '</h3><p>' +
      esc(q.name || "প্রশ্নকারী") + (q.marhala ? ' • ' + esc(q.marhala) : '') + '</p>' +
      '<div class="answer">' + esc(q.answer || "") + '</div></article>'
    ).join("") : '<div class="empty">এখনো কোনো প্রশ্নোত্তর প্রকাশিত হয়নি।</div>';
  }
  window.renderPublicQuestions = renderPublicQuestions;

  function safePublicUrl(value) {
    try {
      const url = new URL(String(value || ""), window.location.origin);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch (_) { return ""; }
  }

  let qssSlideIndex = 0;
  let qssSlideTimer = null;
  function renderHomeSlider() {
    const slider = $("qss-home-slider");
    const copy = slider?.querySelector(".qss-slide-copy");
    const dots = $("qss-slide-dots");
    if (!slider || !copy || !dots) return;
    const slides = (cache.qss_homepage_content || []).filter(r =>
      r.content_type === "slide" && r.is_active !== false
    );
    if (!slides.length) {
      if (qssSlideTimer) clearInterval(qssSlideTimer);
      qssSlideTimer = null;
      slider.classList.remove("has-slide-image");
      slider.style.backgroundImage = "";
      dots.innerHTML = "";
      slider.querySelector(".qss-slider-controls")?.setAttribute("hidden", "");
      return;
    }
    slider.querySelector(".qss-slider-controls")?.removeAttribute("hidden");
    qssSlideIndex = ((qssSlideIndex % slides.length) + slides.length) % slides.length;
    const slide = slides[qssSlideIndex];
    const imageUrl = safePublicUrl(slide.media_url);
    slider.classList.toggle("has-slide-image", !!imageUrl);
    slider.style.backgroundImage = imageUrl
      ? 'linear-gradient(90deg, rgba(225,245,250,.96), rgba(225,245,250,.78) 58%, rgba(225,245,250,.18)), url("' + imageUrl.replace(/"/g, "%22") + '")'
      : "";
    const target = safePublicUrl(slide.link_url);
    copy.innerHTML =
      '<span class="eyebrow">QSS • ঘোষণা</span>' +
      '<h2>' + esc(slide.title || "QSS-এ স্বাগতম") + '</h2>' +
      (slide.body ? '<p>' + esc(slide.body) + '</p>' : '') +
      '<div class="hero-cta"><a class="btn btn-primary" href="' + (target ? esc(target) : "#resources") + '">' +
      (target ? "বিস্তারিত দেখুন" : "বই ও রিসোর্স দেখুন") + '</a>' +
      '<a class="btn btn-green" href="#ask">প্রশ্ন জমা দিন</a></div>';
    dots.innerHTML = slides.map((_, i) =>
      '<button type="button" class="' + (i === qssSlideIndex ? "active" : "") +
      '" data-slide-index="' + i + '" aria-label="স্লাইড ' + (i + 1) + '" aria-current="' + (i === qssSlideIndex ? "true" : "false") + '"></button>'
    ).join("");
    if (qssSlideTimer) clearInterval(qssSlideTimer);
    if (slides.length > 1) qssSlideTimer = setInterval(() => {
      qssSlideIndex = (qssSlideIndex + 1) % slides.length;
      renderHomeSlider();
    }, 6500);
  }

  function renderHomepageContent() {
    const rows = cache.qss_homepage_content || [];
    const notices = rows.filter(r => r.content_type === "notice" && r.is_active !== false);
    const track = $("qss-ticker-track");
    if (track) track.textContent = notices.length
      ? notices.map(n => n.title).join("  •  ")
      : "QSS-এর শিক্ষামূলক আপডেট ও ঘোষণা এখানে প্রকাশিত হবে।";
    const archive = $("qss-notice-archive");
    if (archive) archive.innerHTML = notices.length ? notices.map(n =>
      '<div class="qss-notice-item"><b>' + esc(n.title) + '</b><p>' + esc(n.body || "") + '</p></div>'
    ).join("") : '<p class="sub">এখনো কোনো নোটিশ প্রকাশিত হয়নি।</p>';
    const links = rows.filter(r => r.content_type === "website_link" && r.is_active !== false);
    const linksHost = $("qss-important-links");
    if (linksHost) linksHost.innerHTML = links.length ? links.map(l => {
      const url = safePublicUrl(l.link_url);
      return url ? '<a class="qss-important-link" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(l.title) + '</a>' : "";
    }).join("") : '<p class="sub">গুরুত্বপূর্ণ লিংক শীঘ্রই যুক্ত হবে।</p>';
    renderHomeSlider();
  }
  window.renderHomepageContent = renderHomepageContent;

  function renderPublicStats() {
    const statsHost = $("qss-home-stats");
    const books = cache.books || [];
    const library = cache.qss_library_resources || [];
    const answered = (cache.questions || []).filter(q =>
      String(q.status || "").toLowerCase() === "answered" && String(q.answer || "").trim()
    );
    const defaults = [
      ["প্রকাশিত বই", books.length],
      ["লাইব্রেরি রিসোর্স", library.length],
      ["প্রকাশিত প্রশ্নোত্তর", answered.length],
      ["মোট শিক্ষাসামগ্রী", books.length + library.length + answered.length],
    ];
    const custom = (cache.qss_homepage_content || []).filter(r =>
      r.content_type === "stat" && r.is_active !== false
    );
    if (statsHost) {
      const items = custom.length ? custom : defaults;
      statsHost.innerHTML = items.map(item => {
        const label = custom.length ? item.title : item[0];
        const value = custom.length ? Number(item.metric_value || 0) : item[1];
        return '<div class="qss-stat-tile"><strong>' + value.toLocaleString("bn-BD") +
          '</strong><span>' + esc(label) + '</span></div>';
      }).join("");
    }
    const chart = $("qss-home-chart");
    if (chart) {
      const bars = [["বই", books.length], ["প্রশ্নোত্তর", answered.length], ["লাইব্রেরি", library.length]];
      const max = Math.max(1, ...bars.map(x => x[1]));
      chart.innerHTML = bars.map(([label, value]) =>
        '<div class="qss-chart-bar" title="' + esc(label) + ': ' + value.toLocaleString("bn-BD") + '">' +
        '<b>' + value.toLocaleString("bn-BD") + '</b><i style="height:' + Math.max(4, value / max * 125) +
        'px"></i><span>' + label + '</span></div>'
      ).join("");
    }
    const trend = $("qss-home-trend");
    if (trend) {
      const now = new Date();
      const months = Array.from({ length: 12 }, (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1));
      const sources = [
        { key: "books", rows: books, cls: "members" },
        { key: "questions", rows: answered, cls: "questions" },
        { key: "library", rows: library, cls: "answers" },
      ];
      const buckets = months.map(month => ({ month, values: { books: 0, questions: 0, library: 0 } }));
      sources.forEach(source => source.rows.forEach(row => {
        const date = new Date(row.created_at || row.updated_at || "");
        if (Number.isNaN(date.getTime())) return;
        const key = date.getFullYear() + "-" + date.getMonth();
        const bucket = buckets.find(b => b.month.getFullYear() + "-" + b.month.getMonth() === key);
        if (bucket) bucket.values[source.key]++;
      }));
      const max = Math.max(1, ...buckets.flatMap(b => Object.values(b.values)));
      trend.innerHTML = buckets.map(bucket => {
        const vals = [
          ["books", "members"], ["questions", "questions"], ["library", "answers"]
        ];
        const bars = vals.map(([key, cls]) =>
          '<i class="qss-trend-bar ' + cls + '" style="height:' +
          Math.max(bucket.values[key] ? 4 : 1, bucket.values[key] / max * 95) + 'px" title="' +
          bucket.values[key].toLocaleString("bn-BD") + '"></i>'
        ).join("");
        return '<div class="qss-trend-month"><div class="qss-trend-bars">' + bars +
          '</div><span>' + bucket.month.toLocaleDateString("bn-BD", { month: "short" }) + '</span></div>';
      }).join("");
    }
  }
  window.renderPublicStats = renderPublicStats;

  function initHomepageInteractions() {
    if (window.__qssHomepageInteractionsBound) return;
    window.__qssHomepageInteractionsBound = true;
    $("public-book-search")?.addEventListener("input", renderPublicBooks);
    $("public-marhala")?.addEventListener("change", renderPublicBooks);
    $("library-search")?.addEventListener("input", renderPublicLibrary);
    $("qss-home-slider")?.addEventListener("click", event => {
      const prev = event.target.closest("[data-slide-prev]");
      const next = event.target.closest("[data-slide-next]");
      const dot = event.target.closest("[data-slide-index]");
      const slides = (cache.qss_homepage_content || []).filter(r =>
        r.content_type === "slide" && r.is_active !== false
      );
      if (!slides.length) return;
      if (prev) qssSlideIndex = (qssSlideIndex - 1 + slides.length) % slides.length;
      else if (next) qssSlideIndex = (qssSlideIndex + 1) % slides.length;
      else if (dot) qssSlideIndex = Number(dot.dataset.slideIndex) || 0;
      else return;
      renderHomeSlider();
    });
  }

  /* ---------- Ask question (public) ---------- */
  $("question-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("q-name").value.trim();
    const marhala = $("q-marhala").value;
    const question = $("q-text").value.trim();
    const status = $("question-status");
    status.textContent = "জমা হচ্ছে...";
    try {
      await api("questions", "POST", "", {
        name: name || null, marhala: marhala || null, question, status: "pending",
      }, false);
      status.textContent = "প্রশ্ন জমা হয়েছে। যাচাইয়ের পর প্রকাশ করা হবে।";
      e.target.reset();
    } catch (err) { status.textContent = "ব্যর্থ: " + err.message; }
  });

  /* ---------- Ensure volume helper ---------- */
  async function ensureQssVolumeForRecord(type, record) {
    try {
      record = record || {};
      let examYear = String(record.exam_year ?? record.examYear ?? record.year ?? "").trim();
      let className = String(record.class_name ?? record.className ?? record.marhala ?? "").trim();

      // Admin module may hold a stale/partial cached row; reload authoritative metadata by ID.
      if ((!examYear || !className) && type === "answer" && record.submission_id) {
        const freshRows = await api(
          "answer_submissions", "GET",
          "select=submission_id,exam_year,class_name,subject_name,board_name,madrasa_gender&submission_id=eq." +
            encodeURIComponent(record.submission_id) + "&limit=1"
        ).catch(() => []);
        if (freshRows && freshRows[0]) {
          record = { ...record, ...freshRows[0] };
          examYear = String(record.exam_year ?? record.examYear ?? record.year ?? "").trim();
          className = String(record.class_name ?? record.className ?? record.marhala ?? "").trim();
        }
      }

      if (!examYear || !className) {
        console.warn("ensureQssVolumeForRecord skipped: required exam_year/class_name missing", {
          type, submission_id: record.submission_id || null,
          exam_year: examYear || null, class_name: className || null
        });
        return null;
      }
      const normalized = { ...record, exam_year: examYear, class_name: className };
      const lookup = "volume_type=eq." + encodeURIComponent(type) +
        "&exam_year=eq." + encodeURIComponent(examYear) +
        "&class_name=eq." + encodeURIComponent(className) +
        "&board_name=eq." + encodeURIComponent(normalized.board_name || "") +
        "&" + (normalized.madrasa_gender ? "madrasa_gender=eq." + encodeURIComponent(normalized.madrasa_gender) : "madrasa_gender=is.null");
      const existing = await api("qss_paper_volumes", "GET", "select=volume_id&" + lookup + "&limit=1").catch(() => []);
      if (existing && existing.length) return existing[0].volume_id;
      const title = [examYear, normalized.board_name, className, normalized.subject_name].filter(Boolean).join(" • ");
      const created = await api("qss_paper_volumes", "POST", "", {
        volume_type: type, exam_year: examYear, class_name: className,
        board_name: normalized.board_name || null, subject_name: normalized.subject_name || null,
        madrasa_gender: normalized.madrasa_gender || null,
        title: title || "ভলিউম", price: 0, is_published: false,
      });
      const volId = created && created[0] && created[0].volume_id;
      if (volId && type === "answer" && record.submission_id) {
        await api("qss_answer_volume_items", "POST", "", { volume_id: volId, submission_id: record.submission_id }).catch(() => {});
      }
      return volId;
    } catch (e) { console.warn("ensureQssVolumeForRecord", e); return null; }
  }
  window.ensureQssVolumeForRecord = ensureQssVolumeForRecord;

  /* ---------- Volume helpers (used by modules) ---------- */
  window.qssPastUploadClasses = window.qssPastUploadClasses || [];
  window.qssPastUploadSubjects = window.qssPastUploadSubjects || [];

  /* ---------- Page init ---------- */
  async function init() {
    const page = document.body.dataset.qssPage || "";
    const publicPages = ["home", "public-resources", "public-library", "public-qa"];
    if (publicPages.includes(page)) {
      initHomepageInteractions();
      await loadPublic().catch(() => {});
    }
    if (page === "user-dashboard" || page === "user") {
      // load public + member data
      await loadPublic().catch(() => {});
    }
    // The super-admin hub loader owns module initialization and calls loadAdmin()
    // only after every permission-aware module has registered its cfg/render functions.
    // Loading here first creates a race where cfg-driven tables can remain blank.
    if (page === "admin" && adminSession) {
      await loadAdmin().catch((e) => console.warn("loadAdmin", e));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  /* ---------- Route redirects ---------- */
  (function routeRedirects() {
    const page = document.body.dataset.qssPage || "";
    window.qssOnMemberLoginSuccess = function () {
      if (page === "user" || page === "home") location.href = "/user_dashboard.html";
    };
    window.qssOnAdminLoginSuccess = function () {
      if (page === "admin" || page === "home") { const role = adminSession?.user?.app_metadata?.role; location.href = role === "admin" ? "/admin_dashboard.html" : "/super_admin_hub.html"; }
    };
    window.qssOnLogout = function () { location.href = "/index.html"; };
    if (page === "user-dashboard" && !document.body.classList.contains("is-member")) {
      location.replace("/user.html#member-login");
    }
    if ((page === "admin-dashboard" || page === "super-admin-hub") && !document.body.classList.contains("is-admin")) {
      location.replace("/admin_panel.html#admin");
    }
  })();

})();