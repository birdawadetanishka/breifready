"use strict";

(() => {
  const MAX_MESSAGE_LENGTH = 5000;
  const API_ANALYZE = "/api/analyze";
  const API_HEALTH = "/api/health";
  const DRAFT_KEY = "briefready_saved_draft_v1";

  const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  const PRIORITY_LABELS = {
    high: "High priority",
    medium: "Medium priority",
    low: "Low priority",
  };
  const KIND_LABELS = {
    deliverable: "Deliverable",
    feature: "Feature",
    constraint: "Constraint",
    responsibility: "Responsibility",
    exclusion: "Exclusion",
  };

  const els = {
    searchInput: document.getElementById("page-search-input"),
    actionsMenuBtn: document.getElementById("actions-menu-btn"),
    actionsMenu: document.getElementById("actions-menu"),
    headerStatus: document.getElementById("header-status"),
    draftHeartBtn: document.getElementById("draft-heart-btn"),
    draftStatus: document.getElementById("draft-status"),
    messageInput: document.getElementById("message-input"),
    charCount: document.getElementById("char-count"),
    composerHint: document.getElementById("composer-hint"),
    inputError: document.getElementById("input-error"),
    clearBtn: document.getElementById("clear-btn"),
    clearBtnLabel: document.querySelector("#clear-btn .btn-hold-label"),
    analyseBtn: document.getElementById("analyse-btn"),
    analyseBtnLabel: document.querySelector("#analyse-btn .btn-label"),
    loadingSection: document.getElementById("loading-section"),
    resultsSection: document.getElementById("results-section"),
    rejectedNotice: document.getElementById("rejected-notice"),
    filterButtons: Array.from(document.querySelectorAll(".filter-btn")),
    searchMatchNote: document.getElementById("search-match-note"),
    originalView: document.getElementById("original-message-view"),
    clearHighlightBtn: document.getElementById("clear-highlight-btn"),
    activeNote: document.getElementById("active-highlight-note"),
    groupSections: {
      confirmed: document.getElementById("group-confirmed"),
      unclear: document.getElementById("group-unclear"),
      missing: document.getElementById("group-missing"),
    },
    confirmedCount: document.getElementById("confirmed-count"),
    unclearCount: document.getElementById("unclear-count"),
    missingCount: document.getElementById("missing-count"),
    confirmedList: document.getElementById("confirmed-list"),
    unclearList: document.getElementById("unclear-list"),
    missingList: document.getElementById("missing-list"),
    tabPill: document.getElementById("tab-pill"),
    tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
    tabPanels: {
      questions: document.getElementById("panel-questions"),
      brief: document.getElementById("panel-brief"),
      checklist: document.getElementById("panel-checklist"),
    },
    questionsList: document.getElementById("questions-list"),
    copyAllQuestionsBtn: document.getElementById("copy-all-questions-btn"),
    briefTextarea: document.getElementById("brief-textarea"),
    resetBriefBtn: document.getElementById("reset-brief-btn"),
    copyBriefBtn: document.getElementById("copy-brief-btn"),
    clConfirmedCount: document.getElementById("cl-confirmed-count"),
    clPendingCount: document.getElementById("cl-pending-count"),
    clConfirmedList: document.getElementById("checklist-confirmed-list"),
    clPendingList: document.getElementById("checklist-pending-list"),
    addConfirmedItemBtn: document.getElementById("add-confirmed-item-btn"),
    addPendingItemBtn: document.getElementById("add-pending-item-btn"),
    copyChecklistBtn: document.getElementById("copy-checklist-btn"),
  };

  const state = {
    isAnalysing: false,
    hasResults: false,
    draftSaved: false,
    categoryFilter: "all",
    searchQuery: "",
    activeTab: "questions",
    activeFindingId: null,
    findingsById: new Map(),
    findingsByTitle: new Map(),
    rawResult: null,
    sortedQuestions: [],
    starredQuestions: new Set(),
    generatedBrief: "",
    checklist: {
      confirmed: [],
      to_be_confirmed: [],
    },
    copyTimers: new WeakMap(),
    statusTimer: null,
    nextItemId: 1,
  };

  /* =========================================================
     Motion Helpers
     ========================================================= */

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function hasFinePointer() {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }

  function triggerSquash(el) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove("is-squashing");
    el.getBoundingClientRect();
    el.classList.add("is-squashing");
    window.setTimeout(() => el.classList.remove("is-squashing"), 280);
  }

  function bindMagneticButton(button) {
    if (!button) return;
    button.addEventListener("pointermove", (event) => {
      if (!hasFinePointer() || prefersReducedMotion() || button.disabled) return;
      const rect = button.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      button.classList.add("is-magnetized");
      button.style.setProperty("--mx", `${Math.max(-5, Math.min(5, dx * 0.16)).toFixed(1)}px`);
      button.style.setProperty("--my", `${Math.max(-4, Math.min(4, dy * 0.18)).toFixed(1)}px`);
    });
    const reset = () => {
      button.classList.remove("is-magnetized");
      button.style.setProperty("--mx", "0px");
      button.style.setProperty("--my", "0px");
    };
    button.addEventListener("pointerleave", reset);
    button.addEventListener("pointerup", reset);
  }

  function bindVelocityTilt(card) {
    let lastX = null;
    let lastY = null;
    let lastTime = 0;

    card.addEventListener("pointermove", (event) => {
      if (!hasFinePointer() || prefersReducedMotion()) return;
      const rect = card.getBoundingClientRect();
      const now = performance.now();
      const px = (event.clientX - rect.left) / rect.width - 0.5;
      const py = (event.clientY - rect.top) / rect.height - 0.5;

      let vx = 0;
      let vy = 0;
      if (lastX !== null && now > lastTime) {
        const dt = Math.max(8, now - lastTime);
        vx = (event.clientX - lastX) / dt;
        vy = (event.clientY - lastY) / dt;
      }
      lastX = event.clientX;
      lastY = event.clientY;
      lastTime = now;

      const ry = Math.max(-5, Math.min(5, px * 6 + vx * 2.2));
      const rx = Math.max(-5, Math.min(5, -py * 6 - vy * 2.2));
      card.classList.add("is-tilting");
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    });

    card.addEventListener("pointerleave", () => {
      lastX = null;
      lastY = null;
      card.classList.remove("is-tilting");
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  }

  function populateHeartButton(btn, label) {
    const svgNS = "http://www.w3.org/2000/svg";
    const pathData =
      "M12 20.5c-.3 0-.6-.1-.8-.3C7.2 16.8 4 13.7 4 9.7 4 6.9 6.2 4.8 8.9 4.8c1.4 0 2.5.6 3.1 1.6.6-1 1.7-1.6 3.1-1.6 2.7 0 4.9 2.1 4.9 4.9 0 4-3.2 7.1-7.2 10.5-.2.2-.5.3-.8.3z";

    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "heart-svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");

    const liquidPath = document.createElementNS(svgNS, "path");
    liquidPath.setAttribute("class", "heart-liquid");
    liquidPath.setAttribute("d", pathData);

    const outlinePath = document.createElementNS(svgNS, "path");
    outlinePath.setAttribute("class", "heart-outline");
    outlinePath.setAttribute("d", pathData);

    svg.appendChild(liquidPath);
    svg.appendChild(outlinePath);
    btn.appendChild(svg);

    for (let i = 1; i <= 4; i++) {
      const drop = document.createElement("span");
      drop.className = `heart-drop heart-drop-${i}`;
      drop.setAttribute("aria-hidden", "true");
      btn.appendChild(drop);
    }

    btn.setAttribute("aria-label", label);
    btn.title = label;
  }

  function setHeartState(btn, saved, animate = false) {
    btn.classList.toggle("is-saved", saved);
    btn.setAttribute("aria-pressed", String(saved));
    if (saved && animate && !prefersReducedMotion()) {
      btn.classList.remove("is-popping");
      btn.getBoundingClientRect();
      btn.classList.add("is-popping");
      window.setTimeout(() => btn.classList.remove("is-popping"), 440);
    }
  }

  /* =========================================================
     Origin-Aware Actions Menu & Status
     ========================================================= */

  let menuOpen = false;

  function setHeaderStatus(message, tone = "") {
    if (state.statusTimer) clearTimeout(state.statusTimer);
    els.headerStatus.textContent = message;
    els.headerStatus.classList.remove("is-ok", "is-error");
    if (tone) els.headerStatus.classList.add(tone);
    els.headerStatus.hidden = false;
    state.statusTimer = window.setTimeout(() => {
      els.headerStatus.hidden = true;
      els.headerStatus.textContent = "";
      state.statusTimer = null;
    }, 3500);
  }

  function syncMenuItemStates() {
    for (const item of els.actionsMenu.querySelectorAll(".origin-menu-item")) {
      const action = item.dataset.action;
      if (action === "copy-questions") item.disabled = state.sortedQuestions.length === 0;
      if (action === "copy-brief") item.disabled = !els.briefTextarea.value.trim();
      if (action === "copy-checklist") item.disabled = !state.hasResults;
    }
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    els.actionsMenu.classList.remove("is-open");
    els.actionsMenuBtn.setAttribute("aria-expanded", "false");
    window.setTimeout(() => {
      if (!menuOpen) els.actionsMenu.hidden = true;
    }, prefersReducedMotion() ? 0 : 180);
  }

  function toggleMenu() {
    if (menuOpen) {
      closeMenu();
      return;
    }
    syncMenuItemStates();
    menuOpen = true;
    els.actionsMenu.hidden = false;
    els.actionsMenuBtn.setAttribute("aria-expanded", "true");
    els.actionsMenu.getBoundingClientRect();
    els.actionsMenu.classList.add("is-open");
  }

  async function checkBackendHealth() {
    setHeaderStatus("Checking /api/health...");
    try {
      const response = await fetch(API_HEALTH, { method: "GET" });
      const data = await response.json().catch(() => null);
      if (response.ok && data && data.status === "ok") {
        setHeaderStatus("Connected to BriefReady backend (/api/health ok).", "is-ok");
      } else {
        setHeaderStatus(`Backend responded with status ${response.status}.`, "is-error");
      }
    } catch {
      setHeaderStatus("Cannot reach /api/health. Make sure the FastAPI server is running.", "is-error");
    }
  }

  /* =========================================================
     Draft Saving (Liquid Heart in Composer)
     ========================================================= */

  function saveDraft(text) {
    try {
      localStorage.setItem(DRAFT_KEY, text);
      return true;
    } catch {
      return false;
    }
  }

  function clearSavedDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore storage errors.
    }
  }

  function loadSavedDraft() {
    try {
      const value = localStorage.getItem(DRAFT_KEY);
      if (value && value.trim()) {
        els.messageInput.value = value;
        state.draftSaved = true;
        setHeartState(els.draftHeartBtn, true, false);
        els.draftHeartBtn.setAttribute("aria-label", "Remove saved draft");
        els.draftHeartBtn.title = "Saved draft (click to remove)";
        els.draftStatus.textContent = "Saved draft restored";
      }
    } catch {
      // Ignore storage errors.
    }
  }

  function toggleDraftHeart() {
    if (!state.draftSaved) {
      if (!els.messageInput.value.trim()) {
        els.draftStatus.textContent = "Paste a message first to save it";
        els.messageInput.focus();
        return;
      }
      if (saveDraft(els.messageInput.value)) {
        state.draftSaved = true;
        setHeartState(els.draftHeartBtn, true, true);
        els.draftHeartBtn.setAttribute("aria-label", "Remove saved draft");
        els.draftHeartBtn.title = "Saved draft (click to remove)";
        els.draftStatus.textContent = "Draft saved in browser";
      }
    } else {
      clearSavedDraft();
      state.draftSaved = false;
      setHeartState(els.draftHeartBtn, false, false);
      els.draftHeartBtn.setAttribute("aria-label", "Save draft message in browser");
      els.draftHeartBtn.title = "Save draft in this browser";
      els.draftStatus.textContent = "Saved draft removed";
    }
  }

  /* =========================================================
     Composer & Search Expand Helpers
     ========================================================= */

  function updateCharCount() {
    const length = els.messageInput.value.length;
    els.charCount.textContent = `${length.toLocaleString("en-US")} / ${MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters`;
    els.charCount.classList.toggle("is-over", length > MAX_MESSAGE_LENGTH);
  }

  function showError(message) {
    els.inputError.textContent = message;
    els.inputError.hidden = false;
    els.composerHint.hidden = true;
    els.messageInput.setAttribute("aria-invalid", "true");
    els.messageInput.setAttribute("aria-describedby", "input-error");
  }

  function clearError() {
    els.inputError.textContent = "";
    els.inputError.hidden = true;
    els.composerHint.hidden = false;
    els.messageInput.removeAttribute("aria-invalid");
    els.messageInput.setAttribute("aria-describedby", "composer-hint");
  }

  function formatCount(count) {
    return count === 1 ? "1 item" : `${count} items`;
  }

  function lookupFindingByTitle(title) {
    if (!title) return undefined;
    return (
      state.findingsByTitle.get(title) ||
      state.findingsByTitle.get(title.trim().toLowerCase())
    );
  }

  function updateTabLabels() {
    const qBtn = els.tabButtons.find((btn) => btn.dataset.tab === "questions");
    const cBtn = els.tabButtons.find((btn) => btn.dataset.tab === "checklist");
    if (qBtn) {
      const qCount = state.sortedQuestions.length;
      qBtn.textContent = qCount > 0 ? `Questions (${qCount})` : "Questions";
    }
    if (cBtn) {
      const cCount = state.checklist.confirmed.length + state.checklist.to_be_confirmed.length;
      cBtn.textContent = cCount > 0 ? `Checklist (${cCount})` : "Checklist";
    }
    const activeBtn = els.tabButtons.find((btn) => btn.dataset.tab === state.activeTab);
    if (activeBtn && !els.resultsSection.hidden) {
      positionTabPill(activeBtn, true);
    }
  }

  function clearResults() {
    state.hasResults = false;
    state.rawResult = null;
    state.activeFindingId = null;
    state.findingsById.clear();
    state.findingsByTitle.clear();
    state.sortedQuestions = [];
    state.starredQuestions.clear();
    state.generatedBrief = "";
    state.checklist = { confirmed: [], to_be_confirmed: [] };
    state.categoryFilter = "all";

    for (const btn of els.filterButtons) {
      btn.classList.toggle("is-active", btn.dataset.category === "all");
    }

    els.resultsSection.hidden = true;
    els.rejectedNotice.hidden = true;
    els.rejectedNotice.textContent = "";
    els.searchMatchNote.hidden = true;
    els.activeNote.hidden = true;
    els.activeNote.textContent = "";
    els.clearHighlightBtn.hidden = true;

    els.originalView.replaceChildren();
    els.confirmedList.replaceChildren();
    els.unclearList.replaceChildren();
    els.missingList.replaceChildren();
    els.questionsList.replaceChildren();
    els.clConfirmedList.replaceChildren();
    els.clPendingList.replaceChildren();

    els.confirmedCount.textContent = "";
    els.unclearCount.textContent = "";
    els.missingCount.textContent = "";
    els.clConfirmedCount.textContent = "";
    els.clPendingCount.textContent = "";

    els.briefTextarea.value = "";
    els.copyBriefBtn.disabled = true;
    els.resetBriefBtn.hidden = true;
    updateTabLabels();
    syncMenuItemStates();
  }

  function setLoading(loading) {
    state.isAnalysing = loading;
    els.analyseBtn.disabled = loading;
    els.clearBtn.disabled = loading;
    els.messageInput.readOnly = loading;
    els.analyseBtn.classList.toggle("is-loading", loading);
    els.analyseBtn.setAttribute("aria-busy", String(loading));
    els.analyseBtnLabel.textContent = loading ? "Analysing request" : "Analyse request";
    els.loadingSection.hidden = !loading;
  }

  /* =========================================================
     Exact Evidence Highlighting
     ========================================================= */

  function isWordChar(ch) {
    return ch !== "" && /[A-Za-z0-9_]/.test(ch);
  }

  function findQuoteRange(text, quote) {
    if (!quote) return null;
    let index = text.indexOf(quote);
    let fallback = null;

    while (index !== -1) {
      if (fallback === null) {
        fallback = { start: index, end: index + quote.length };
      }
      const before = index > 0 ? text[index - 1] : "";
      const after = index + quote.length < text.length ? text[index + quote.length] : "";
      const leftOk = !isWordChar(quote[0]) || !isWordChar(before);
      const rightOk = !isWordChar(quote[quote.length - 1]) || !isWordChar(after);

      if (leftOk && rightOk) {
        return { start: index, end: index + quote.length };
      }
      index = text.indexOf(quote, index + 1);
    }

    return fallback;
  }

  function renderMarkedMessage(originalMessage, spans) {
    const fragment = document.createDocumentFragment();
    const length = originalMessage.length;

    if (!spans.length) {
      fragment.appendChild(document.createTextNode(originalMessage));
      els.originalView.replaceChildren(fragment);
      return;
    }

    const boundaries = new Set([0, length]);
    for (const span of spans) {
      boundaries.add(span.start);
      boundaries.add(span.end);
    }

    const points = Array.from(boundaries).sort((a, b) => a - b);

    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i];
      const end = points[i + 1];
      if (end <= start) continue;

      const segmentText = originalMessage.slice(start, end);
      const covering = spans.filter((s) => s.start <= start && s.end >= end);

      if (!covering.length) {
        fragment.appendChild(document.createTextNode(segmentText));
        continue;
      }

      const mark = document.createElement("mark");
      mark.className = "doc-mark";
      const ids = [];
      const seenIds = new Set();
      let hasConfirmed = false;
      let hasUnclear = false;
      const titles = [];

      for (const s of covering) {
        if (!seenIds.has(s.findingId)) {
          seenIds.add(s.findingId);
          ids.push(s.findingId);
          const item = state.findingsById.get(s.findingId);
          if (item) titles.push(`${item.categoryLabel}: ${item.title}`);
        }
        if (s.category === "confirmed") hasConfirmed = true;
        if (s.category === "unclear") hasUnclear = true;
      }

      if (hasConfirmed) mark.classList.add("has-confirmed");
      if (hasUnclear) mark.classList.add("has-unclear");

      mark.dataset.findingIds = ids.join(",");
      mark.title = titles.join(" | ");
      mark.setAttribute("role", "button");
      mark.setAttribute("tabindex", "0");
      mark.textContent = segmentText;

      mark.addEventListener("click", () => handleMarkActivate(ids));
      mark.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleMarkActivate(ids);
        }
      });

      fragment.appendChild(mark);
    }

    els.originalView.replaceChildren(fragment);
  }

  function handleMarkActivate(ids) {
    if (!ids.length) return;
    const currentIndex = ids.indexOf(state.activeFindingId);
    const nextId = currentIndex >= 0 ? ids[(currentIndex + 1) % ids.length] : ids[0];
    setActiveFinding(nextId, { scrollMessage: false, scrollFinding: true });
  }

  function clearActiveHighlight() {
    state.activeFindingId = null;
    for (const node of document.querySelectorAll(".finding-item.is-active")) {
      node.classList.remove("is-active");
      node.setAttribute("aria-pressed", "false");
    }
    for (const mark of els.originalView.querySelectorAll(".doc-mark.is-active")) {
      mark.classList.remove("is-active");
    }
    els.activeNote.hidden = true;
    els.activeNote.textContent = "";
    els.clearHighlightBtn.hidden = true;
  }

  function setActiveFinding(findingId, options = {}) {
    const { scrollMessage = true, scrollFinding = false } = options;
    const finding = state.findingsById.get(findingId);
    if (!finding) return;

    state.activeFindingId = findingId;

    for (const node of document.querySelectorAll(".finding-item")) {
      const isMatch = node.dataset.findingId === findingId;
      node.classList.toggle("is-active", isMatch);
      node.setAttribute("aria-pressed", String(isMatch));
      if (isMatch && scrollFinding) {
        node.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          block: "center",
        });
      }
    }

    let firstMark = null;
    for (const mark of els.originalView.querySelectorAll(".doc-mark")) {
      const ids = (mark.dataset.findingIds || "").split(",");
      const isMatch = ids.includes(findingId);
      mark.classList.toggle("is-active", isMatch);
      if (isMatch && !firstMark) firstMark = mark;
    }

    if (finding.category === "missing") {
      els.activeNote.textContent = `Missing — ${finding.title}. No quote exists in the original message.`;
    } else if (firstMark) {
      els.activeNote.textContent = `Highlighted — ${finding.categoryLabel}: ${finding.title}`;
    } else {
      els.activeNote.textContent = `Selected — ${finding.categoryLabel}: ${finding.title}.`;
    }

    els.activeNote.hidden = false;
    els.clearHighlightBtn.hidden = false;

    if (firstMark && scrollMessage) {
      firstMark.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center",
      });
    }
  }

  /* =========================================================
     Filtering & Search across Findings + Questions
     ========================================================= */

  function applyFilters() {
    if (!state.hasResults) return;
    const query = state.searchQuery.trim().toLowerCase();
    let visibleFindings = 0;

    for (const category of ["confirmed", "unclear", "missing"]) {
      const section = els.groupSections[category];
      const matchesCat = state.categoryFilter === "all" || state.categoryFilter === category;
      section.hidden = !matchesCat;
      if (!matchesCat) continue;

      const items = section.querySelectorAll(".finding-item");
      items.forEach((node) => {
        const record = state.findingsById.get(node.dataset.findingId);
        const hay = record
          ? `${record.title} ${record.detail} ${record.reason} ${record.kind} ${record.evidence.join(" ")}`.toLowerCase()
          : "";
        const match = !query || hay.includes(query);
        node.hidden = !match;
        if (match) visibleFindings++;
      });
    }

    const qRows = els.questionsList.querySelectorAll(".question-row");
    let visibleQuestions = 0;
    qRows.forEach((row) => {
      const match = !query || row.textContent.toLowerCase().includes(query);
      row.hidden = !match;
      if (match) visibleQuestions++;
    });

    if (query) {
      els.searchMatchNote.textContent = `Showing ${visibleFindings} finding(s) and ${visibleQuestions} question(s) matching "${state.searchQuery.trim()}".`;
      els.searchMatchNote.hidden = false;
    } else {
      els.searchMatchNote.hidden = true;
      els.searchMatchNote.textContent = "";
    }
  }

  /* =========================================================
     Renderers
     ========================================================= */

  function renderFindingGroup(container, countEl, items, category, emptyText, spans, originalMessage) {
    countEl.textContent = formatCount(items.length);
    const fragment = document.createDocumentFragment();

    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "finding-empty";
      empty.textContent = emptyText;
      fragment.appendChild(empty);
      container.replaceChildren(fragment);
      return;
    }

    const categoryLabel =
      category === "confirmed" ? "Confirmed" : category === "unclear" ? "Unclear" : "Missing";

    items.forEach((raw, index) => {
      const findingId = `${category}-${index}`;
      const record = {
        id: findingId,
        category,
        categoryLabel,
        title: raw.title || "",
        detail: raw.detail || "",
        reason: raw.reason || "",
        kind: raw.kind || "",
        evidence: Array.isArray(raw.evidence) ? raw.evidence : [],
      };
      state.findingsById.set(findingId, record);

      if (record.title && !state.findingsByTitle.has(record.title)) {
        state.findingsByTitle.set(record.title, findingId);
      }
      const normTitle = record.title.trim().toLowerCase();
      if (normTitle && !state.findingsByTitle.has(normTitle)) {
        state.findingsByTitle.set(normTitle, findingId);
      }

      const btn = document.createElement("div");
      btn.className = `finding-item finding-${category}`;
      btn.dataset.findingId = findingId;
      btn.setAttribute("role", "button");
      btn.setAttribute("tabindex", "0");
      btn.setAttribute("aria-pressed", "false");

      const meta = document.createElement("div");
      meta.className = "finding-meta";

      const catSpan = document.createElement("span");
      catSpan.className = "finding-category";
      catSpan.textContent = categoryLabel;
      meta.appendChild(catSpan);

      if (category === "confirmed" && record.kind) {
        const kindSpan = document.createElement("span");
        kindSpan.className = "finding-kind";
        kindSpan.textContent = KIND_LABELS[record.kind] || record.kind;
        meta.appendChild(kindSpan);
      }
      btn.appendChild(meta);

      const title = document.createElement("h3");
      title.className = "finding-title";
      title.textContent = record.title;
      btn.appendChild(title);

      const detail = document.createElement("p");
      detail.className = "finding-detail";
      detail.textContent = record.detail;
      btn.appendChild(detail);

      if ((category === "unclear" || category === "missing") && record.reason) {
        const reason = document.createElement("p");
        reason.className = "finding-reason";
        const label = document.createElement("span");
        label.className = "finding-reason-label";
        label.textContent = category === "unclear" ? "Why unclear:" : "Why it matters:";
        reason.appendChild(label);
        reason.appendChild(document.createTextNode(record.reason));
        btn.appendChild(reason);
      }

      if (category === "confirmed" || category === "unclear") {
        if (record.evidence.length) {
          const evidenceBlock = document.createElement("div");
          evidenceBlock.className = "evidence-block";

          record.evidence.forEach((quote) => {
            const range = findQuoteRange(originalMessage, quote);
            if (range) {
              spans.push({ start: range.start, end: range.end, findingId, category });
            }

            const quoteEl = document.createElement("p");
            quoteEl.className = `evidence-quote${category === "unclear" ? " is-unclear" : ""}`;

            const quoteLabel = document.createElement("span");
            quoteLabel.className = "evidence-label";
            quoteLabel.textContent = "Evidence quote";
            quoteEl.appendChild(quoteLabel);
            quoteEl.appendChild(document.createTextNode(`"${quote}"`));
            evidenceBlock.appendChild(quoteEl);
          });

          btn.appendChild(evidenceBlock);
        }
      } else {
        const noQuote = document.createElement("p");
        noQuote.className = "no-quote-note";
        noQuote.textContent = "No quote in the original message.";
        btn.appendChild(noQuote);
      }

      const toggleFinding = () => {
        if (state.activeFindingId === findingId) {
          clearActiveHighlight();
        } else {
          setActiveFinding(findingId, { scrollMessage: true, scrollFinding: false });
        }
      };

      btn.addEventListener("click", toggleFinding);
      btn.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          toggleFinding();
        }
      });

      fragment.appendChild(btn);
    });

    container.replaceChildren(fragment);
  }

  function renderQuestions(questions) {
    const sorted = [...questions].sort((a, b) => {
      const pa = PRIORITY_ORDER[a.priority] ?? 99;
      const pb = PRIORITY_ORDER[b.priority] ?? 99;
      return pa - pb;
    });
    state.sortedQuestions = sorted;

    els.copyAllQuestionsBtn.disabled = sorted.length === 0;
    const fragment = document.createDocumentFragment();

    if (!sorted.length) {
      const empty = document.createElement("p");
      empty.className = "finding-empty";
      empty.textContent = "No clarification questions were returned for this request.";
      fragment.appendChild(empty);
      els.questionsList.replaceChildren(fragment);
      return;
    }

    sorted.forEach((item, idx) => {
      const row = document.createElement("div");
      const priorityKey = item.priority in PRIORITY_LABELS ? item.priority : "low";
      row.className = `question-row priority-${priorityKey}`;

      const body = document.createElement("div");
      const meta = document.createElement("div");
      meta.className = "question-meta";

      const pLabel = document.createElement("span");
      pLabel.className = "priority-label";
      pLabel.textContent = PRIORITY_LABELS[priorityKey];
      meta.appendChild(pLabel);

      if (item.related_to) {
        const targetId = lookupFindingByTitle(item.related_to);
        if (targetId) {
          const link = document.createElement("button");
          link.type = "button";
          link.className = "related-link";
          link.textContent = `Related to: ${item.related_to}`;
          link.addEventListener("click", () => {
            setActiveFinding(targetId, { scrollMessage: true, scrollFinding: true });
          });
          meta.appendChild(link);
        } else {
          const span = document.createElement("span");
          span.className = "related-link";
          span.textContent = `Related to: ${item.related_to}`;
          meta.appendChild(span);
        }
      }

      const text = document.createElement("p");
      text.className = "question-text";
      text.textContent = item.question;

      body.appendChild(meta);
      body.appendChild(text);

      const actionWrap = document.createElement("div");
      actionWrap.className = "question-actions";

      const heartBtn = document.createElement("button");
      heartBtn.type = "button";
      heartBtn.className = "heart-btn";
      populateHeartButton(heartBtn, "Bookmark question");
      setHeartState(heartBtn, state.starredQuestions.has(idx), false);
      heartBtn.addEventListener("click", () => {
        if (state.starredQuestions.has(idx)) {
          state.starredQuestions.delete(idx);
          setHeartState(heartBtn, false, false);
        } else {
          state.starredQuestions.add(idx);
          setHeartState(heartBtn, true, true);
        }
      });

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-secondary btn-compact btn-copy";
      copyBtn.textContent = "Copy question";
      copyBtn.addEventListener("click", () => {
        copyTextWithFeedback(item.question, copyBtn, "Copy question");
      });

      actionWrap.appendChild(heartBtn);
      actionWrap.appendChild(copyBtn);

      row.appendChild(body);
      row.appendChild(actionWrap);
      fragment.appendChild(row);
    });

    els.questionsList.replaceChildren(fragment);
  }

  function autoSizeTextarea(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }

  function renderChecklistSection(bucketKey) {
    const items = state.checklist[bucketKey];
    const container = bucketKey === "confirmed" ? els.clConfirmedList : els.clPendingList;
    const countEl = bucketKey === "confirmed" ? els.clConfirmedCount : els.clPendingCount;
    countEl.textContent = formatCount(items.length);

    const fragment = document.createDocumentFragment();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "checklist-empty";
      empty.textContent =
        bucketKey === "confirmed"
          ? "No confirmed checklist items."
          : "No items waiting to be confirmed.";
      fragment.appendChild(empty);
      container.replaceChildren(fragment);
      return;
    }

    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = `checklist-item${item.checked ? " is-checked" : ""}`;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "checklist-checkbox";
      checkbox.checked = item.checked;
      checkbox.setAttribute("aria-label", `Mark "${item.task || "item"}" complete`);
      checkbox.addEventListener("change", () => {
        item.checked = checkbox.checked;
        row.classList.toggle("is-checked", item.checked);
        triggerSquash(checkbox);
      });

      const input = document.createElement("textarea");
      input.className = "checklist-input";
      input.rows = 1;
      input.value = item.task;
      input.placeholder =
        bucketKey === "confirmed" ? "Confirmed task" : "Item to confirm with client";
      input.setAttribute("aria-label", bucketKey === "confirmed" ? "Confirmed item" : "Item to confirm");
      input.addEventListener("input", () => {
        item.task = input.value;
        checkbox.setAttribute("aria-label", `Mark "${item.task || "item"}" complete`);
        autoSizeTextarea(input);
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "text-btn checklist-remove";
      removeBtn.textContent = "Remove";
      removeBtn.addEventListener("click", () => {
        state.checklist[bucketKey] = state.checklist[bucketKey].filter((entry) => entry.id !== item.id);
        renderChecklistSection(bucketKey);
        updateTabLabels();
      });

      row.appendChild(checkbox);
      row.appendChild(input);
      row.appendChild(removeBtn);
      fragment.appendChild(row);
    });

    container.replaceChildren(fragment);

    requestAnimationFrame(() => {
      for (const textarea of container.querySelectorAll(".checklist-input")) {
        autoSizeTextarea(textarea);
      }
    });
  }

  function addChecklistItem(bucketKey) {
    state.checklist[bucketKey].push({
      id: state.nextItemId++,
      task: "",
      checked: false,
    });
    renderChecklistSection(bucketKey);
    updateTabLabels();

    const container = bucketKey === "confirmed" ? els.clConfirmedList : els.clPendingList;
    const inputs = container.querySelectorAll(".checklist-input");
    const lastInput = inputs[inputs.length - 1];
    if (lastInput) lastInput.focus();
  }

  function buildChecklistCopyText() {
    const formatBucket = (items) => {
      const cleaned = items.filter((item) => item.task.trim().length > 0);
      if (!cleaned.length) return ["- None"];
      return cleaned.map((item) => `${item.checked ? "[x]" : "[ ]"} ${item.task.trim()}`);
    };

    return [
      "Confirmed",
      ...formatBucket(state.checklist.confirmed),
      "",
      "To be confirmed",
      ...formatBucket(state.checklist.to_be_confirmed),
    ].join("\n");
  }

  function buildQuestionsCopyText() {
    return state.sortedQuestions
      .map((item, idx) => {
        const label = PRIORITY_LABELS[item.priority] || item.priority;
        return `${idx + 1}. (${label}) ${item.question}`;
      })
      .join("\n");
  }

  async function writeToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const temp = document.createElement("textarea");
    temp.value = text;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.top = "-9999px";
    temp.style.left = "-9999px";
    document.body.appendChild(temp);
    temp.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(temp);
    if (!ok) throw new Error("Copy command rejected");
  }

  async function copyTextWithFeedback(text, button, originalLabel) {
    const existingTimer = state.copyTimers.get(button);
    if (existingTimer) clearTimeout(existingTimer);

    try {
      await writeToClipboard(text);
      button.textContent = "Copied";
      button.classList.add("is-copied");
      button.classList.remove("is-failed");
    } catch {
      button.textContent = "Copy failed";
      button.classList.add("is-failed");
      button.classList.remove("is-copied");
    }

    const timer = window.setTimeout(() => {
      button.textContent = originalLabel;
      button.classList.remove("is-copied", "is-failed");
      state.copyTimers.delete(button);
    }, 1800);
    state.copyTimers.set(button, timer);
  }

  function positionTabPill(activeBtn, immediate = false) {
    if (!activeBtn || els.resultsSection.hidden) return;
    if (immediate) els.tabPill.style.transition = "none";
    els.tabPill.style.width = `${activeBtn.offsetWidth}px`;
    els.tabPill.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    if (immediate) {
      els.tabPill.getBoundingClientRect();
      els.tabPill.style.transition = "";
    }
  }

  function selectTab(tabKey, { immediate = false, focusButton = false } = {}) {
    state.activeTab = tabKey;
    let activeBtn = null;

    for (const btn of els.tabButtons) {
      const isSelected = btn.dataset.tab === tabKey;
      btn.setAttribute("aria-selected", String(isSelected));
      btn.tabIndex = isSelected ? 0 : -1;
      if (isSelected) activeBtn = btn;
    }

    for (const [key, panel] of Object.entries(els.tabPanels)) {
      panel.hidden = key !== tabKey;
    }

    if (activeBtn) {
      positionTabPill(activeBtn, immediate);
      if (focusButton) activeBtn.focus();
    }

    if (tabKey === "checklist") {
      requestAnimationFrame(() => {
        for (const textarea of els.tabPanels.checklist.querySelectorAll(".checklist-input")) {
          autoSizeTextarea(textarea);
        }
      });
    }
  }

  function renderResults(data) {
    state.hasResults = true;
    state.rawResult = data;

    const originalMessage = typeof data.original_message === "string" ? data.original_message : "";
    const confirmed = Array.isArray(data.confirmed) ? data.confirmed : [];
    const unclear = Array.isArray(data.unclear) ? data.unclear : [];
    const missing = Array.isArray(data.missing) ? data.missing : [];
    const questions = Array.isArray(data.questions) ? data.questions : [];
    const checklist = Array.isArray(data.checklist) ? data.checklist : [];
    const rejectedCount = typeof data.rejected_count === "number" ? data.rejected_count : 0;

    if (rejectedCount > 0) {
      els.rejectedNotice.textContent =
        rejectedCount === 1
          ? "1 finding was removed because its quote did not match the original message verbatim."
          : `${rejectedCount} findings were removed because their quotes did not match the original message verbatim.`;
      els.rejectedNotice.hidden = false;
    } else {
      els.rejectedNotice.hidden = true;
    }

    const spans = [];
    renderFindingGroup(
      els.confirmedList,
      els.confirmedCount,
      confirmed,
      "confirmed",
      "No explicitly confirmed requirements were identified.",
      spans,
      originalMessage
    );
    renderFindingGroup(
      els.unclearList,
      els.unclearCount,
      unclear,
      "unclear",
      "No vague or contradictory phrases were flagged.",
      spans,
      originalMessage
    );
    renderFindingGroup(
      els.missingList,
      els.missingCount,
      missing,
      "missing",
      "No missing implementation decisions were identified.",
      spans,
      originalMessage
    );

    renderMarkedMessage(originalMessage, spans);
    renderQuestions(questions);

    state.generatedBrief = typeof data.brief === "string" ? data.brief : "";
    els.briefTextarea.value = state.generatedBrief;
    els.copyBriefBtn.disabled = !state.generatedBrief.trim();
    els.resetBriefBtn.hidden = true;

    state.checklist = {
      confirmed: checklist
        .filter((item) => item && item.status === "confirmed")
        .map((item) => ({
          id: state.nextItemId++,
          task: typeof item.task === "string" ? item.task : "",
          checked: false,
        })),
      to_be_confirmed: checklist
        .filter((item) => item && item.status === "to_be_confirmed")
        .map((item) => ({
          id: state.nextItemId++,
          task: typeof item.task === "string" ? item.task : "",
          checked: false,
        })),
    };
    renderChecklistSection("confirmed");
    renderChecklistSection("to_be_confirmed");

    state.activeTab = "questions";
    els.resultsSection.hidden = false;
    if (!prefersReducedMotion()) {
      els.resultsSection.classList.remove("is-handoff");
      els.resultsSection.getBoundingClientRect();
      els.resultsSection.classList.add("is-handoff");
    }
    updateTabLabels();
    selectTab("questions", { immediate: true });
    applyFilters();
    syncMenuItemStates();

    els.resultsSection.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }

  function extractErrorMessage(payload, status) {
    if (payload && typeof payload === "object") {
      if (typeof payload.detail === "string" && payload.detail.trim()) {
        return payload.detail.trim();
      }
      if (Array.isArray(payload.detail) && payload.detail.length) {
        const first = payload.detail[0];
        if (first && typeof first.msg === "string") {
          return first.msg.replace(/^Value error,\s*/i, "");
        }
      }
    }
    if (status === 405) {
      return "This page is running on a static server (such as Live Server) that cannot process POST /api/analyze. Open BriefReady from the FastAPI server URL instead (for example http://127.0.0.1:8011).";
    }
    if (status === 422) {
      return "Please paste a valid client message (up to 5,000 characters).";
    }
    if (status >= 500) {
      return "The analysis service ran into an error. Please try again.";
    }
    return `Request failed with status ${status}. Please try again.`;
  }

  async function handleAnalyse() {
    if (state.isAnalysing) return;

    const rawMessage = els.messageInput.value;
    if (!rawMessage.trim()) {
      clearResults();
      showError("Please paste a client request before analysing.");
      els.messageInput.focus();
      return;
    }

    if (rawMessage.length > MAX_MESSAGE_LENGTH) {
      clearResults();
      showError(
        `This message is ${rawMessage.length.toLocaleString("en-US")} characters. The limit is ${MAX_MESSAGE_LENGTH.toLocaleString("en-US")} characters.`
      );
      els.messageInput.focus();
      return;
    }

    clearError();
    clearResults();
    setLoading(true);

    try {
      const response = await fetch(API_ANALYZE, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: rawMessage }),
      });

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }

      if (!response.ok) {
        showError(extractErrorMessage(payload, response.status));
        return;
      }

      if (!payload || typeof payload !== "object" || typeof payload.original_message !== "string") {
        showError("The server returned an unexpected response format. Please try again.");
        return;
      }

      renderResults(payload);
    } catch {
      showError(
        "Could not reach the BriefReady server. Make sure the backend is running and open this page from the server URL."
      );
    } finally {
      setLoading(false);
    }
  }

  /* =========================================================
     Hold to Confirm Clear
     ========================================================= */

  let holdTimer = null;

  function resetHoldClear() {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    els.clearBtn.classList.remove("is-holding");
    if (!els.clearBtn.classList.contains("is-confirmed")) {
      els.clearBtnLabel.textContent = "Hold to clear";
    }
  }

  function startHoldClear(event) {
    if (state.isAnalysing) return;
    if (event.type === "keydown" && event.repeat) return;
    if (event.type === "keydown" && event.key !== " " && event.key !== "Enter") return;
    if (!els.messageInput.value && !state.hasResults) {
      showError("Nothing to clear yet.");
      window.setTimeout(() => {
        if (els.inputError.textContent === "Nothing to clear yet.") clearError();
      }, 1500);
      return;
    }
    if (holdTimer) return;

    els.clearBtn.classList.add("is-holding");
    els.clearBtnLabel.textContent = "Keep holding...";
    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      els.clearBtn.classList.remove("is-holding");
      els.clearBtn.classList.add("is-confirmed");
      els.clearBtnLabel.textContent = "Cleared";

      els.messageInput.value = "";
      clearError();
      clearResults();
      updateCharCount();
      els.messageInput.focus();

      window.setTimeout(() => {
        els.clearBtn.classList.remove("is-confirmed");
        els.clearBtnLabel.textContent = "Hold to clear";
      }, 650);
    }, 850);
  }

  /* =========================================================
     Event Wiring
     ========================================================= */

  // Populate draft Liquid Heart and restore saved draft
  populateHeartButton(els.draftHeartBtn, "Save draft message in browser");
  loadSavedDraft();
  els.draftHeartBtn.addEventListener("click", toggleDraftHeart);

  // Search Expand
  els.searchInput.addEventListener("input", () => {
    state.searchQuery = els.searchInput.value;
    const wrap = els.searchInput.closest(".search-expand-wrap");
    if (wrap) wrap.classList.toggle("has-value", state.searchQuery.trim().length > 0);
    applyFilters();
  });

  // Origin-Aware Menu
  els.actionsMenuBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleMenu();
  });
  els.actionsMenu.addEventListener("click", (event) => {
    const item = event.target.closest(".origin-menu-item");
    if (!item || item.disabled) return;
    const action = item.dataset.action;
    closeMenu();
    if (action === "focus-input") {
      els.messageInput.focus();
    } else if (action === "health") {
      checkBackendHealth();
    } else if (action === "copy-questions") {
      writeToClipboard(buildQuestionsCopyText())
        .then(() => setHeaderStatus("Copied all questions.", "is-ok"))
        .catch(() => setHeaderStatus("Could not copy questions.", "is-error"));
    } else if (action === "copy-brief") {
      writeToClipboard(els.briefTextarea.value)
        .then(() => setHeaderStatus("Copied project brief.", "is-ok"))
        .catch(() => setHeaderStatus("Could not copy project brief.", "is-error"));
    } else if (action === "copy-checklist") {
      writeToClipboard(buildChecklistCopyText())
        .then(() => setHeaderStatus("Copied checklist.", "is-ok"))
        .catch(() => setHeaderStatus("Could not copy checklist.", "is-error"));
    }
  });

  // Findings category toggles (Toggle Squash)
  els.filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.categoryFilter = btn.dataset.category;
      for (const other of els.filterButtons) {
        other.classList.toggle("is-active", other === btn);
      }
      triggerSquash(btn);
      applyFilters();
    });
  });

  // Composer events
  els.messageInput.addEventListener("input", () => {
    updateCharCount();
    if (state.draftSaved && els.messageInput.value.trim()) {
      saveDraft(els.messageInput.value);
      els.draftStatus.textContent = "Draft updated";
    }
    if (!els.inputError.hidden && els.messageInput.value.trim() && els.messageInput.value.length <= MAX_MESSAGE_LENGTH) {
      clearError();
    }
  });
  els.messageInput.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      handleAnalyse();
    }
  });

  els.analyseBtn.addEventListener("click", handleAnalyse);

  // Hold to clear
  els.clearBtn.addEventListener("pointerdown", startHoldClear);
  els.clearBtn.addEventListener("pointerup", resetHoldClear);
  els.clearBtn.addEventListener("pointerleave", resetHoldClear);
  els.clearBtn.addEventListener("pointercancel", resetHoldClear);
  els.clearBtn.addEventListener("keydown", startHoldClear);
  els.clearBtn.addEventListener("keyup", resetHoldClear);

  els.clearHighlightBtn.addEventListener("click", clearActiveHighlight);

  els.copyAllQuestionsBtn.addEventListener("click", () => {
    const text = buildQuestionsCopyText();
    if (!text) return;
    copyTextWithFeedback(text, els.copyAllQuestionsBtn, "Copy all questions");
  });

  els.copyBriefBtn.addEventListener("click", () => {
    copyTextWithFeedback(els.briefTextarea.value, els.copyBriefBtn, "Copy brief");
  });

  els.briefTextarea.addEventListener("input", () => {
    els.resetBriefBtn.hidden = els.briefTextarea.value === state.generatedBrief;
    els.copyBriefBtn.disabled = !els.briefTextarea.value.trim();
    syncMenuItemStates();
  });

  els.resetBriefBtn.addEventListener("click", () => {
    els.briefTextarea.value = state.generatedBrief;
    els.resetBriefBtn.hidden = true;
    els.copyBriefBtn.disabled = !state.generatedBrief.trim();
    syncMenuItemStates();
    els.briefTextarea.focus();
  });

  els.copyChecklistBtn.addEventListener("click", () => {
    copyTextWithFeedback(buildChecklistCopyText(), els.copyChecklistBtn, "Copy checklist");
  });

  els.addConfirmedItemBtn.addEventListener("click", () => addChecklistItem("confirmed"));
  els.addPendingItemBtn.addEventListener("click", () => addChecklistItem("to_be_confirmed"));

  els.tabButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => selectTab(btn.dataset.tab));
    btn.addEventListener("keydown", (event) => {
      let nextIdx = -1;
      if (event.key === "ArrowRight") nextIdx = (idx + 1) % els.tabButtons.length;
      if (event.key === "ArrowLeft") nextIdx = (idx - 1 + els.tabButtons.length) % els.tabButtons.length;
      if (event.key === "Home") nextIdx = 0;
      if (event.key === "End") nextIdx = els.tabButtons.length - 1;
      if (nextIdx !== -1) {
        event.preventDefault();
        selectTab(els.tabButtons[nextIdx].dataset.tab, { focusButton: true });
      }
    });
  });

  document.addEventListener("click", (event) => {
    if (menuOpen && !els.actionsMenu.contains(event.target) && !els.actionsMenuBtn.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (menuOpen) {
        closeMenu();
        els.actionsMenuBtn.focus();
      } else if (state.activeFindingId) {
        clearActiveHighlight();
      }
    }
  });

  window.addEventListener("resize", () => {
    const activeBtn = els.tabButtons.find((btn) => btn.dataset.tab === state.activeTab);
    if (activeBtn && !els.resultsSection.hidden) {
      positionTabPill(activeBtn, true);
    }
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const activeBtn = els.tabButtons.find((btn) => btn.dataset.tab === state.activeTab);
      if (activeBtn && !els.resultsSection.hidden) {
        positionTabPill(activeBtn, true);
      }
    });
  }

  // Bind Magnetic Button and Velocity Tilt cards
  bindMagneticButton(els.analyseBtn);
  for (const card of document.querySelectorAll(".tilt-card")) {
    bindVelocityTilt(card);
  }

  updateCharCount();
})();
