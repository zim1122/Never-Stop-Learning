(function () {
  "use strict";

  const DATA = (window.MASTER_BOOK_DATA = window.MASTER_BOOK_DATA || { chapters: {} });
  const loadedScripts = {};

  // DOM Elements
  const readingContainer = document.getElementById("readingContainer");
  const sidebar = document.getElementById("sidebar");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const sidebarToggleBtn = document.getElementById("sidebarToggleBtn");
  const sidebarTree = document.getElementById("sidebarTree");
  const tocFilterInput = document.getElementById("tocFilterInput");
  const globalSearchInput = document.getElementById("globalSearchInput");
  const clearSearchBtn = document.getElementById("clearSearchBtn");
  const searchDropdown = document.getElementById("searchResultsDropdown");
  const toggleSuppBtn = document.getElementById("toggleSuppBtn");
  const suppStateLabel = document.getElementById("suppStateLabel");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeIconSun = document.getElementById("themeIconSun");
  const themeIconMoon = document.getElementById("themeIconMoon");
  const backToTopBtn = document.getElementById("backToTopBtn");

  // UI State
  let currentRoute = { view: "home", chapterId: null, anchorId: null };
  const expandedChapters = new Set();

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadChapterScript(chapterId) {
    if (DATA.chapters[chapterId]) {
      return Promise.resolve(DATA.chapters[chapterId]);
    }
    if (loadedScripts[chapterId]) {
      return loadedScripts[chapterId];
    }
    loadedScripts[chapterId] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "data/" + encodeURIComponent(chapterId) + ".js";
      script.onload = function () {
        if (DATA.chapters[chapterId]) {
          resolve(DATA.chapters[chapterId]);
        } else {
          reject(new Error("Chapter payload missing for " + chapterId));
        }
      };
      script.onerror = function () {
        reject(new Error("Failed to load data/" + chapterId + ".js"));
      };
      document.body.appendChild(script);
    });
    return loadedScripts[chapterId];
  }

  // Theme & Extra Notes Preferences
  function initPreferences() {
    let savedTheme = null;
    let savedSupp = null;
    try {
      savedTheme = localStorage.getItem("master_book_theme");
      savedSupp = localStorage.getItem("master_book_supp");
    } catch (_) {}

    const prefersDark =
      window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(savedTheme || (prefersDark ? "dark" : "light"));
    applySupp(savedSupp !== "off");
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "dark") {
      themeIconSun.classList.remove("hidden");
      themeIconMoon.classList.add("hidden");
    } else {
      themeIconSun.classList.add("hidden");
      themeIconMoon.classList.remove("hidden");
    }
    try {
      localStorage.setItem("master_book_theme", theme);
    } catch (_) {}
  }

  function applySupp(show) {
    document.body.classList.toggle("hide-supplementary", !show);
    toggleSuppBtn.classList.toggle("active", show);
    suppStateLabel.textContent = show ? "ON" : "OFF";
    try {
      localStorage.setItem("master_book_supp", show ? "on" : "off");
    } catch (_) {}
  }

  // Mobile Drawer
  function closeMobileSidebar() {
    sidebar.classList.remove("open");
    sidebarBackdrop.classList.add("hidden");
  }

  function toggleMobileSidebar() {
    const isOpen = sidebar.classList.toggle("open");
    sidebarBackdrop.classList.toggle("hidden", !isOpen);
  }

  // Sidebar TOC Tree
  function renderSidebarTree(filterQuery) {
    if (!DATA.manifest) return;
    const q = (filterQuery || "").trim().toLowerCase();
    const chapters = DATA.manifest.chapters || [];
    const htmlParts = [];

    chapters.forEach((ch) => {
      const chLabel =
        ch.chapter_num === 0
          ? "Front Matter & Index"
          : ch.chapter_num + ". " + ch.title;
      const chMatch =
        !q ||
        chLabel.toLowerCase().includes(q) ||
        (ch.bangla_title || "").toLowerCase().includes(q);

      const matchingTopics = [];
      (ch.topics || []).forEach((t) => {
        const tMatch =
          !q ||
          t.title.toLowerCase().includes(q) ||
          (t.bangla_subtitle || "").toLowerCase().includes(q);
        const matchingSubs = (t.subtopics || []).filter(
          (s) =>
            !q ||
            s.title.toLowerCase().includes(q) ||
            (s.bangla_subtitle || "").toLowerCase().includes(q)
        );
        if (chMatch || tMatch || matchingSubs.length > 0) {
          matchingTopics.push({
            topic: t,
            subs: q && !chMatch && !tMatch ? matchingSubs : t.subtopics || [],
          });
        }
      });

      if (q && !chMatch && matchingTopics.length === 0) {
        return;
      }

      const isExpanded = q ? true : expandedChapters.has(ch.chapter_id);
      const isActive =
        currentRoute.view === "chapter" && currentRoute.chapterId === ch.chapter_id;

      let topicsHtml = "";
      if (isExpanded && matchingTopics.length > 0) {
        topicsHtml += '<div class="toc-topics-list">';
        matchingTopics.forEach(({ topic, subs }) => {
          topicsHtml +=
            '<button type="button" class="toc-topic-btn" data-ch="' +
            escapeHtml(ch.chapter_id) +
            '" data-anchor="' +
            escapeHtml(topic.id) +
            '">' +
            "<span>" +
            escapeHtml(topic.title) +
            "</span>" +
            (topic.pdf_page
              ? '<span class="toc-page-pill">p.' + escapeHtml(topic.pdf_page) + "</span>"
              : "") +
            "</button>";

          subs.forEach((s) => {
            topicsHtml +=
              '<button type="button" class="toc-subtopic-btn" data-ch="' +
              escapeHtml(ch.chapter_id) +
              '" data-anchor="' +
              escapeHtml(s.id) +
              '">' +
              "<span>" +
              escapeHtml(s.title) +
              "</span>" +
              (s.pdf_page
                ? '<span class="toc-page-pill">p.' + escapeHtml(s.pdf_page) + "</span>"
                : "") +
              "</button>";
          });
        });
        topicsHtml += "</div>";
      }

      htmlParts.push(
        '<div class="toc-chapter">' +
          '<div class="toc-chapter-row">' +
          '<button type="button" class="toc-expand-btn" data-toggle-ch="' +
          escapeHtml(ch.chapter_id) +
          '" aria-label="Expand topics">' +
          (isExpanded ? "&#9662;" : "&#9656;") +
          "</button>" +
          '<button type="button" class="toc-chapter-btn' +
          (isActive ? " active" : "") +
          '" data-ch="' +
          escapeHtml(ch.chapter_id) +
          '">' +
          "<span>" +
          escapeHtml(chLabel) +
          "</span>" +
          '<span class="toc-page-pill">PDF ' +
          escapeHtml(ch.pdf_page_range) +
          "</span>" +
          "</button>" +
          "</div>" +
          topicsHtml +
          "</div>"
      );
    });

    sidebarTree.innerHTML =
      htmlParts.join("") ||
      '<div class="search-empty">No matching chapters or topics.</div>';

    document.querySelectorAll(".nav-home-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-nav") === currentRoute.view);
    });
  }

  // Render Helpers for Blocks
  function renderSupplementary(bn, en) {
    if (!bn && !en) return "";
    return (
      '<div class="supplementary-box">' +
      '<div class="supp-heading">সহায়ক ব্যাখ্যা • Supplementary Note</div>' +
      (bn ? '<div class="preserve-lines">' + escapeHtml(bn) + "</div>" : "") +
      (en ? '<div class="supp-en preserve-lines">' + escapeHtml(en) + "</div>" : "") +
      "</div>"
    );
  }

  function parseAnswerKeys(ansStr) {
    if (!ansStr) return new Set();
    const cleaned = String(ansStr).toLowerCase();
    const matches = cleaned.match(/\b[a-e]\b/g) || [];
    return new Set(matches);
  }

  const PYQ_CATEGORY_META = {
    bb: { cls: "pyq-card-bb", label: "Bangladesh Bank", priority: 0 },
    other_bank: { cls: "pyq-card-other-bank", label: "Other Bank", priority: 1 },
    bcs_govt: { cls: "pyq-card-bcs-govt", label: "BCS & Govt Job", priority: 2 },
  };

  function getSortedPyqs(targetId) {
    const map = DATA.additionalPyqs && DATA.additionalPyqs.byTargetId;
    if (!map || !map[targetId] || !Array.isArray(map[targetId])) return [];
    return map[targetId].slice().sort((a, b) => {
      const yearDiff = (b.year || 0) - (a.year || 0);
      if (yearDiff !== 0) return yearDiff;
      const pa = (PYQ_CATEGORY_META[a.category] || { priority: 9 }).priority;
      const pb = (PYQ_CATEGORY_META[b.category] || { priority: 9 }).priority;
      if (pa !== pb) return pa - pb;
      const examDiff = String(a.exam_name || "").localeCompare(String(b.exam_name || ""));
      if (examDiff !== 0) return examDiff;
      return String(a.id || "").localeCompare(String(b.id || ""));
    });
  }

  function getChapterPyqCount(chapterId) {
    const counts =
      DATA.additionalPyqs &&
      DATA.additionalPyqs.meta &&
      DATA.additionalPyqs.meta.by_chapter;
    return (counts && counts[chapterId]) || 0;
  }

  function getTotalPyqCount() {
    return (
      (DATA.additionalPyqs &&
        DATA.additionalPyqs.meta &&
        DATA.additionalPyqs.meta.total) ||
      0
    );
  }

  function renderAdditionalPyqsSection(targetId) {
    const items = getSortedPyqs(targetId);
    if (items.length === 0) return "";

    const cardsHtml = items
      .map((item, idx) => {
        const cat = PYQ_CATEGORY_META[item.category] || PYQ_CATEGORY_META.bcs_govt;
        const ansKeys = parseAnswerKeys(item.answer);
        const examYearLabel =
          (item.exam_name || "Government Recruitment Exam") +
          (item.year ? " \u2022 " + item.year : "");
        const dateBadge =
          item.exam_date && String(item.exam_date) !== String(item.year)
            ? '<span class="pyq-date-pill">' + escapeHtml(item.exam_date) + "</span>"
            : "";
        const unverifiedBadge =
          item.verified === false
            ? '<span class="pyq-unverified-badge" title="' +
              escapeHtml(item.unverified_note || "Source or year requires further verification") +
              '">Unverified Source/Year</span>'
            : "";

        const optsHtml =
          item.options && item.options.length > 0
            ? '<div class="q-options-row">' +
              item.options
                .map((o) => {
                  const keyLower = String(o.key || "").trim().toLowerCase();
                  const isAns = ansKeys.has(keyLower);
                  return (
                    '<button type="button" class="q-option" data-opt-key="' +
                    escapeHtml(keyLower) +
                    '" data-is-correct="' +
                    (isAns ? "true" : "false") +
                    '">' +
                    '<span class="q-opt-key">' +
                    escapeHtml(o.key) +
                    ")</span>" +
                    '<span class="q-opt-text">' +
                    escapeHtml(o.text) +
                    "</span>" +
                    "</button>"
                  );
                })
                .join("") +
              "</div>"
            : "";

        return (
          '<div class="question-card pyq-card ' +
          cat.cls +
          '" id="' +
          escapeHtml(item.id) +
          '" data-pyq-category="' +
          escapeHtml(item.category) +
          '" data-pyq-year="' +
          escapeHtml(item.year) +
          '">' +
          '<div class="pyq-meta-bar">' +
          '<span class="pyq-cat-pill">' +
          escapeHtml(cat.label) +
          "</span>" +
          '<span class="pyq-exam-badge">' +
          escapeHtml(examYearLabel) +
          "</span>" +
          dateBadge +
          unverifiedBadge +
          "</div>" +
          '<div class="q-top-row"><div class="q-prompts">' +
          '<div class="q-prompt-line preserve-lines"><span class="q-num">PYQ-' +
          (idx + 1) +
          ".</span>" +
          escapeHtml(item.prompt) +
          "</div>" +
          "</div></div>" +
          optsHtml +
          '<div class="q-actions-row">' +
          '<button type="button" class="q-toggle-btn" data-q-action="reveal">Show Answer</button>' +
          "</div>" +
          '<div class="q-reveal-panel hidden">' +
          '<div class="q-ans-line">' +
          (item.answer
            ? '<span class="ans-badge">Ans: ' + escapeHtml(item.answer) + "</span>"
            : "") +
          '<button type="button" class="q-toggle-btn q-reset-btn" data-q-action="reset">Hide / Reset</button>' +
          "</div>" +
          "</div>" +
          (item.explanation_bn
            ? '<div class="q-details-block">' +
              '<div class="book-expl-box"><strong>ব্যাখ্যা:</strong> ' +
              escapeHtml(item.explanation_bn) +
              "</div>" +
              "</div>"
            : "") +
          "</div>"
        );
      })
      .join("");

    return (
      '<section class="additional-pyq-section" id="pyq-section-' +
      escapeHtml(targetId) +
      '" aria-label="Additional Previous Year Questions (2020-2026)">' +
      '<div class="additional-pyq-header">' +
      '<div class="additional-pyq-title-wrap">' +
      '<h4 class="additional-pyq-heading">Additional Previous Year Questions (2020–2026)</h4>' +
      '<span class="pyq-count-pill">' +
      items.length +
      (items.length === 1 ? " Question" : " Questions") +
      "</span>" +
      "</div>" +
      '<div class="pyq-legend">' +
      '<span class="pyq-legend-item bb">Bangladesh Bank</span>' +
      '<span class="pyq-legend-item other-bank">Other Bank</span>' +
      '<span class="pyq-legend-item bcs-govt">BCS &amp; Govt Job</span>' +
      "</div>" +
      "</div>" +
      cardsHtml +
      "</section>"
    );
  }

  function renderBlock(b) {
    const t = b.type;
    if (t === "definition") {
      const exList = (b.examples || [])
        .map((ex) => '<li class="preserve-lines">' + escapeHtml(ex) + "</li>")
        .join("");
      return (
        '<div class="content-block definition-card">' +
        (b.term ? '<div class="def-term">' + escapeHtml(b.term) + "</div>" : "") +
        '<div class="preserve-lines">' +
        escapeHtml(b.original_text) +
        "</div>" +
        (exList ? '<ul class="examples-list">' + exList + "</ul>" : "") +
        renderSupplementary(b.supplementary_bn, b.supplementary_en) +
        "</div>"
      );
    }

    if (t === "rule") {
      const exList = (b.examples || [])
        .map((ex) => '<li class="preserve-lines">' + escapeHtml(ex) + "</li>")
        .join("");
      return (
        '<div class="content-block rule-card">' +
        (b.label || b.title
          ? '<div class="rule-header">' +
            (b.label ? '<span class="rule-badge">' + escapeHtml(b.label) + "</span>" : "") +
            (b.title ? '<span class="rule-title">' + escapeHtml(b.title) + "</span>" : "") +
            "</div>"
          : "") +
        '<div class="preserve-lines">' +
        escapeHtml(b.original_text) +
        "</div>" +
        (b.structure
          ? '<div class="structure-pill preserve-lines">' + escapeHtml(b.structure) + "</div>"
          : "") +
        (exList ? '<ul class="examples-list">' + exList + "</ul>" : "") +
        (b.exceptions
          ? '<div class="exceptions-line preserve-lines"><strong>ব্যতিক্রম / Exception:</strong> ' +
            escapeHtml(b.exceptions) +
            "</div>"
          : "") +
        renderSupplementary(b.supplementary_bn, b.supplementary_en) +
        "</div>"
      );
    }

    if (t === "note") {
      return (
        '<div class="content-block note-card">' +
        '<div class="preserve-lines">' +
        (b.label ? '<span class="note-label">' + escapeHtml(b.label) + ":</span>" : "") +
        escapeHtml(b.original_text) +
        "</div>" +
        (b.source_ref
          ? '<div class="source-ref-line">Reference: ' + escapeHtml(b.source_ref) + "</div>"
          : "") +
        renderSupplementary(b.supplementary_bn, b.supplementary_en) +
        "</div>"
      );
    }

    if (t === "paragraph") {
      return (
        '<div class="content-block paragraph-block">' +
        "<div>" +
        escapeHtml(b.original_text) +
        "</div>" +
        renderSupplementary(b.supplementary_bn, b.supplementary_en) +
        "</div>"
      );
    }

    if (t === "table") {
      const headers = b.headers || [];
      const rows = b.rows || [];
      const thead =
        headers.length > 0
          ? "<thead><tr>" +
            headers.map((h) => "<th>" + escapeHtml(h) + "</th>").join("") +
            "</tr></thead>"
          : "";
      const tbody =
        "<tbody>" +
        rows
          .map(
            (r) =>
              "<tr>" +
              (Array.isArray(r) ? r : [r]).map((c) => "<td>" + escapeHtml(c) + "</td>").join("") +
              "</tr>"
          )
          .join("") +
        "</tbody>";
      return (
        '<div class="content-block table-card">' +
        (b.caption ? '<div class="table-caption">' + escapeHtml(b.caption) + "</div>" : "") +
        '<div class="table-scroll"><table class="book-table">' +
        thead +
        tbody +
        "</table></div>" +
        (b.footnote
          ? '<div class="table-footnote preserve-lines">' + escapeHtml(b.footnote) + "</div>"
          : "") +
        renderSupplementary(b.supplementary_bn, b.supplementary_en) +
        "</div>"
      );
    }

    if (t === "diagram") {
      const svgRaw = String(b.svg || "");
      const safeSvg =
        svgRaw.trim().startsWith("<svg") && !/<script/i.test(svgRaw) ? svgRaw : "";
      return (
        '<div class="content-block diagram-card">' +
        (b.title ? '<h4 class="diagram-title">' + escapeHtml(b.title) + "</h4>" : "") +
        (safeSvg ? '<div class="diagram-svg-wrap">' + safeSvg + "</div>" : "") +
        (b.explanation_original
          ? '<div class="diagram-explanation">' + escapeHtml(b.explanation_original) + "</div>"
          : "") +
        renderSupplementary(b.supplementary_bn, b.supplementary_en) +
        "</div>"
      );
    }

    if (t === "question_group") {
      const qs = b.questions || [];
      let html = '<div class="content-block">';
      if (b.section_label) {
        html += '<div class="question-group-banner">' + escapeHtml(b.section_label) + "</div>";
      }
      qs.forEach((q) => {
        const ansKeys = parseAnswerKeys(q.answer);
        const prompts = q.prompts || [];
        const promptsHtml =
          prompts.length > 0
            ? prompts
                .map((pr, idx) => {
                  const numPrefix =
                    idx === 0 && q.number
                      ? '<span class="q-num">' + escapeHtml(q.number) + ".</span>"
                      : "";
                  return (
                    '<div class="q-prompt-line preserve-lines">' +
                    numPrefix +
                    escapeHtml(pr) +
                    "</div>"
                  );
                })
                .join("")
            : q.number
            ? '<div class="q-prompt-line"><span class="q-num">' +
              escapeHtml(q.number) +
              ".</span></div>"
            : "";

        const sourcesHtml =
          q.exam_sources && q.exam_sources.length > 0
            ? '<div class="q-sources">' +
              q.exam_sources
                .map((s) => '<span class="q-source-tag">' + escapeHtml(s) + "</span>")
                .join("") +
              "</div>"
            : "";

        const optsHtml =
          q.options && q.options.length > 0
            ? '<div class="q-options-row">' +
              q.options
                .map((o) => {
                  const keyLower = String(o.key || "").trim().toLowerCase();
                  const isAns = ansKeys.has(keyLower);
                  return (
                    '<button type="button" class="q-option" data-opt-key="' +
                    escapeHtml(keyLower) +
                    '" data-is-correct="' +
                    (isAns ? "true" : "false") +
                    '">' +
                    '<span class="q-opt-key">' +
                    escapeHtml(o.key) +
                    ")</span>" +
                    '<span class="q-opt-text">' +
                    escapeHtml(o.text) +
                    "</span>" +
                    "</button>"
                  );
                })
                .join("") +
              "</div>"
            : "";

        const hasAnswerInfo = Boolean(q.answer || q.handwritten_note);
        const hasDetailsInfo = Boolean(
          q.book_explanation || q.book_reference || q.supplementary_bn
        );

        html +=
          '<div class="question-card">' +
          '<div class="q-top-row"><div class="q-prompts">' +
          promptsHtml +
          "</div></div>" +
          sourcesHtml +
          optsHtml +
          (hasAnswerInfo
            ? '<div class="q-actions-row">' +
              '<button type="button" class="q-toggle-btn" data-q-action="reveal">Show Answer</button>' +
              "</div>" +
              '<div class="q-reveal-panel hidden">' +
              '<div class="q-ans-line">' +
              (q.answer
                ? '<span class="ans-badge">Ans: ' + escapeHtml(q.answer) + "</span>"
                : "") +
              (q.handwritten_note
                ? '<span class="handwritten-badge">Scan margin note: ' +
                  escapeHtml(q.handwritten_note) +
                  "</span>"
                : "") +
              '<button type="button" class="q-toggle-btn q-reset-btn" data-q-action="reset">Hide / Reset</button>' +
              "</div>" +
              "</div>"
            : "") +
          (hasDetailsInfo
            ? '<div class="q-details-block">' +
              (q.book_explanation
                ? '<div class="book-expl-box"><strong>বইয়ের ব্যাখ্যা:</strong> ' +
                  escapeHtml(q.book_explanation) +
                  "</div>"
                : "") +
              (q.book_reference
                ? '<div class="source-ref-line">Source: ' + escapeHtml(q.book_reference) + "</div>"
                : "") +
              renderSupplementary(q.supplementary_bn, null) +
              "</div>"
            : "") +
          "</div>";
      });
      html += "</div>";
      return html;
    }

    if (t === "unreadable_notice") {
      return (
        '<div class="content-block unreadable-card">' +
        "<strong>Scan / Print Legibility Notice (" +
        escapeHtml(b.location || "Page region") +
        "):</strong> " +
        escapeHtml(b.reason || "") +
        (b.partial_text
          ? '<div class="preserve-lines" style="margin-top:0.3rem;"><em>Legible text:</em> ' +
            escapeHtml(b.partial_text) +
            "</div>"
          : "") +
        "</div>"
      );
    }

    // Fallback so nothing is ever lost
    return (
      '<div class="content-block paragraph-block">' +
      escapeHtml(b.original_text || JSON.stringify(b)) +
      "</div>"
    );
  }

  function renderBlocksWithPageMarkers(blocks, pageNotesMap, pageTracker) {
    let html = "";
    (blocks || []).forEach((b) => {
      if (b.pdf_page && b.pdf_page !== pageTracker.lastPdfPage) {
        pageTracker.lastPdfPage = b.pdf_page;
        html +=
          '<div class="page-break-marker" id="pdf-page-' +
          escapeHtml(b.pdf_page) +
          '">PDF Page ' +
          escapeHtml(b.pdf_page) +
          (b.book_page ? " &bull; Book Page " + escapeHtml(b.book_page) : "") +
          "</div>";
        const notes = pageNotesMap[b.pdf_page];
        if (notes && notes.length > 0 && !pageTracker.shownNotesPages.has(b.pdf_page)) {
          pageTracker.shownNotesPages.add(b.pdf_page);
          notes.forEach((n) => {
            html += '<div class="page-scan-note">Scan Note: ' + escapeHtml(n) + "</div>";
          });
        }
      }
      html += renderBlock(b);
    });
    return html;
  }

  // Views
  function renderHomeView() {
    const m = DATA.manifest;
    if (!m) {
      readingContainer.innerHTML =
        '<div class="unreadable-card">Book manifest not yet compiled.</div>';
      return;
    }
    const totals = m.totals || {};
    const totalPyqs = getTotalPyqCount();
    const cardsHtml = (m.chapters || [])
      .map((ch) => {
        const numText =
          ch.chapter_num === 0 ? "Front Matter (i–viii)" : "Chapter " + ch.chapter_num;
        const chPyq = getChapterPyqCount(ch.chapter_id);
        return (
          '<button type="button" class="chapter-card" data-open-ch="' +
          escapeHtml(ch.chapter_id) +
          '">' +
          "<div>" +
          '<div class="chapter-card-num">' +
          escapeHtml(numText) +
          "</div>" +
          '<div class="chapter-card-title">' +
          escapeHtml(ch.title) +
          "</div>" +
          '<div class="chapter-card-bn">' +
          escapeHtml(ch.bangla_title || "") +
          "</div>" +
          "</div>" +
          '<div class="chapter-card-meta">' +
          "<span>PDF pp. " +
          escapeHtml(ch.pdf_page_range) +
          "</span>" +
          "<span>&bull; Book pp. " +
          escapeHtml(ch.book_pages) +
          "</span>" +
          "<span>&bull; " +
          escapeHtml(ch.stats.topics + ch.stats.subtopics) +
          " topics</span>" +
          (ch.stats.questions > 0
            ? "<span>&bull; " + escapeHtml(ch.stats.questions) + " Qs</span>"
            : "") +
          (chPyq > 0
            ? '<span class="pyq-inline-pill">+' + escapeHtml(chPyq) + " PYQs (2020–26)</span>"
            : "") +
          "</div>" +
          "</button>"
        );
      })
      .join("");

    readingContainer.innerHTML =
      '<section class="hero-card">' +
      '<span class="hero-eyebrow">' +
      escapeHtml(m.book.edition) +
      "</span>" +
      '<h1 class="hero-title">' +
      escapeHtml(m.book.title) +
      "</h1>" +
      '<p class="hero-author">Written &amp; Edited by <strong>' +
      escapeHtml(m.book.author) +
      "</strong> &bull; " +
      escapeHtml(m.book.publisher) +
      " (ISBN: " +
      escapeHtml(m.book.isbn) +
      ")</p>" +
      '<div class="hero-stats-grid">' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(totals.pages_processed) +
      " / " +
      escapeHtml(totals.total_pdf_pages) +
      '</div><div class="stat-label">PDF Pages Processed</div></div>' +
      '<div class="stat-box"><div class="stat-value">Front + 21</div><div class="stat-label">Chapters in Uploaded PDF</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml((totals.topics_count || 0) + (totals.subtopics_count || 0)) +
      '</div><div class="stat-label">Topics &amp; Subtopics</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(totals.tables_count || 0) +
      '</div><div class="stat-label">Complete Tables</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(totals.questions_count || 0) +
      '</div><div class="stat-label">Exam Questions &amp; Answers</div></div>' +
      (totalPyqs > 0
        ? '<div class="stat-box"><div class="stat-value">+' +
          escapeHtml(totalPyqs) +
          '</div><div class="stat-label">Verified PYQs (2020–2026)</div></div>'
        : "") +
      "</div>" +
      '<div class="scope-banner"><strong>PDF Completeness Note:</strong> ' +
      escapeHtml(m.book.scope_note) +
      "</div>" +
      "</section>" +
      '<div class="home-section-header">' +
      "<h2>All Chapters in Original Book Order</h2>" +
      '<div class="toolbar-btns">' +
      '<button type="button" class="small-btn" data-go-view="full-index">View Full 59-Chapter Book Index</button>' +
      '<button type="button" class="small-btn" data-go-view="coverage">Coverage &amp; Scan Report</button>' +
      "</div>" +
      "</div>" +
      '<div class="chapters-grid">' +
      cardsHtml +
      "</div>";
  }

  function renderFullIndexView() {
    const m = DATA.manifest;
    if (!m) return;
    const rows = (m.full_book_index || [])
      .map((item) => {
        let pill = "";
        let action = escapeHtml(item.name);
        if (item.status === "complete") {
          pill = '<span class="status-pill complete">Complete in PDF</span>';
          action =
            '<a href="#' +
            escapeHtml(item.chapter_id) +
            '" style="color:var(--accent);font-weight:600;text-decoration:none;">' +
            escapeHtml(item.name) +
            "</a>";
        } else if (item.status === "partial") {
          pill =
            '<span class="status-pill partial">Part 1 in PDF (pp. 267–295)</span>';
          action =
            '<a href="#' +
            escapeHtml(item.chapter_id) +
            '" style="color:var(--accent);font-weight:600;text-decoration:none;">' +
            escapeHtml(item.name) +
            "</a>";
        } else {
          pill = '<span class="status-pill not_in_pdf">Not in uploaded 305-p. PDF</span>';
        }
        return (
          "<tr>" +
          "<td>" +
          escapeHtml(item.sl_no) +
          "</td>" +
          "<td>" +
          action +
          "</td>" +
          "<td>" +
          escapeHtml(item.book_page) +
          "</td>" +
          "<td>" +
          pill +
          "</td>" +
          "</tr>"
        );
      })
      .join("");

    readingContainer.innerHTML =
      '<div class="chapter-header-card">' +
      '<span class="page-badge">PDF Pages 8–9 &bull; Book Pages vi–vii</span>' +
      '<h1 class="chapter-main-title">Complete Printed Book Index (Topics 1–59)</h1>' +
      '<p class="chapter-bn-subtitle">বইয়ের মূল সূচিপত্র (১–৫৯) হুবহু সংরক্ষিত। আপলোডকৃত ৩০৫ পৃষ্ঠার PDF-এ অধ্যায় ১–২০ সম্পূর্ণ এবং অধ্যায় ২১-এর প্রথম অংশ (বই পৃষ্ঠা ২৬৭–২৯৫) অন্তর্ভুক্ত রয়েছে।</p>' +
      "</div>" +
      '<div class="topic-section"><div class="topic-body">' +
      '<div class="table-scroll"><table class="book-table">' +
      "<thead><tr><th>Sl. No.</th><th>Name of the Topics</th><th>Book Page No.</th><th>Uploaded PDF Status</th></tr></thead>" +
      "<tbody>" +
      rows +
      "</tbody></table></div>" +
      "</div></div>";
  }

  function renderCoverageView() {
    const cov = DATA.coverage;
    if (!cov) return;
    const t = cov.totals || {};
    const chRows = (cov.chapters || [])
      .map(
        (c) =>
          "<tr>" +
          '<td><a href="#' +
          escapeHtml(c.chapter_id) +
          '" style="color:var(--accent);font-weight:600;text-decoration:none;">' +
          escapeHtml(c.title) +
          "</a></td>" +
          "<td>PDF " +
          escapeHtml(c.pdf_page_range) +
          "</td>" +
          "<td>" +
          escapeHtml(c.book_pages) +
          "</td>" +
          "<td>" +
          escapeHtml(c.topics + c.subtopics) +
          "</td>" +
          "<td>" +
          escapeHtml(c.rules) +
          "</td>" +
          "<td>" +
          escapeHtml(c.tables) +
          "</td>" +
          "<td>" +
          escapeHtml(c.diagrams) +
          "</td>" +
          "<td>" +
          escapeHtml(c.questions) +
          "</td>" +
          "</tr>"
      )
      .join("");

    const noticesRows = (cov.scan_and_incomplete_notices || [])
      .map(
        (n) =>
          "<tr>" +
          "<td>PDF p. " +
          escapeHtml(n.pdf_page) +
          (n.book_page ? " (Book p. " + escapeHtml(n.book_page) + ")" : "") +
          "</td>" +
          "<td>" +
          escapeHtml(n.chapter_title) +
          "</td>" +
          "<td>" +
          escapeHtml(n.type === "unreadable_notice" ? "Obscured/Clipped Region" : "Scan/Print Note") +
          "</td>" +
          "<td>" +
          escapeHtml(n.text) +
          "</td>" +
          "</tr>"
      )
      .join("");

    readingContainer.innerHTML =
      '<div class="chapter-header-card">' +
      '<h1 class="chapter-main-title">Page-by-Page Verification &amp; Coverage Report</h1>' +
      '<p class="chapter-bn-subtitle">মূল ৩০৫ পৃষ্ঠার PDF-এর সাথে ক্রস-চেককৃত সম্পূর্ণতার প্রতিবেদন</p>' +
      '<div class="hero-stats-grid">' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(t.pages_processed) +
      " / " +
      escapeHtml(t.total_pdf_pages) +
      '</div><div class="stat-label">PDF Pages Processed</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(t.chapters_count) +
      '</div><div class="stat-label">Sections (Front + 21 Ch.)</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(t.topics_count + t.subtopics_count) +
      '</div><div class="stat-label">Topics &amp; Subtopics</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(t.tables_count) +
      '</div><div class="stat-label">Tables Preserved</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(t.diagrams_count) +
      '</div><div class="stat-label">Diagrams (SVG)</div></div>' +
      '<div class="stat-box"><div class="stat-value">' +
      escapeHtml(t.questions_count) +
      '</div><div class="stat-label">Numbered Questions</div></div>' +
      "</div>" +
      '<div class="scope-banner">' +
      escapeHtml(cov.incomplete_book_notice) +
      "</div>" +
      "</div>" +
      '<div class="topic-section"><div class="topic-summary"><h3 class="topic-summary-title">Chapter-wise Content Breakdown</h3></div><div class="topic-body">' +
      '<div class="table-scroll"><table class="book-table">' +
      "<thead><tr><th>Chapter</th><th>PDF Pages</th><th>Book Pages</th><th>Topics &amp; Subtopics</th><th>Rules</th><th>Tables</th><th>Diagrams</th><th>Questions</th></tr></thead>" +
      "<tbody>" +
      chRows +
      "</tbody></table></div></div></div>" +
      '<div class="topic-section"><div class="topic-summary"><h3 class="topic-summary-title">Documented Scan Imperfections, Smudges &amp; Margin Notes (' +
      escapeHtml((cov.scan_and_incomplete_notices || []).length) +
      ')</h3></div><div class="topic-body">' +
      '<div class="table-scroll"><table class="book-table">' +
      "<thead><tr><th>Page</th><th>Chapter</th><th>Category</th><th>Details</th></tr></thead>" +
      "<tbody>" +
      (noticesRows || '<tr><td colspan="4">None</td></tr>') +
      "</tbody></table></div></div></div>";
  }

  function renderPagination(chapterId) {
    const chapters = (DATA.manifest && DATA.manifest.chapters) || [];
    const idx = chapters.findIndex((c) => c.chapter_id === chapterId);
    if (idx === -1) return "";
    const prev = idx > 0 ? chapters[idx - 1] : null;
    const next = idx < chapters.length - 1 ? chapters[idx + 1] : null;

    return (
      '<nav class="chapter-pagination" aria-label="Chapter Pagination">' +
      (prev
        ? '<button type="button" class="page-nav-btn prev" data-open-ch="' +
          escapeHtml(prev.chapter_id) +
          '">' +
          '<span class="page-nav-dir">&larr; Previous Chapter</span>' +
          '<span class="page-nav-title">' +
          escapeHtml(
            prev.chapter_num === 0
              ? prev.title
              : prev.chapter_num + ". " + prev.title
          ) +
          "</span></button>"
        : "<div></div>") +
      (next
        ? '<button type="button" class="page-nav-btn next" data-open-ch="' +
          escapeHtml(next.chapter_id) +
          '">' +
          '<span class="page-nav-dir">Next Chapter &rarr;</span>' +
          '<span class="page-nav-title">' +
          escapeHtml(next.chapter_num + ". " + next.title) +
          "</span></button>"
        : "<div></div>") +
      "</nav>"
    );
  }

  async function renderChapterView(chapterId, anchorId) {
    readingContainer.innerHTML =
      '<div class="hero-card">Loading chapter content...</div>';
    try {
      const ch = await loadChapterScript(chapterId);
      const pageNotesMap = {};
      (ch.page_anchors || []).forEach((pa) => {
        if (pa.pdf_page && pa.scan_notes && pa.scan_notes.length > 0) {
          pageNotesMap[pa.pdf_page] = (pageNotesMap[pa.pdf_page] || []).concat(pa.scan_notes);
        }
      });

      const pageTracker = { lastPdfPage: null, shownNotesPages: new Set() };

      const topicsHtml = (ch.topics || [])
        .map((t) => {
          const tBlocksHtml = renderBlocksWithPageMarkers(t.blocks, pageNotesMap, pageTracker);
          const subsHtml = (t.subtopics || [])
            .map((s) => {
              return (
                '<div class="subtopic-section" id="' +
                escapeHtml(s.id) +
                '">' +
                '<div class="subtopic-header">' +
                '<h3 class="subtopic-title">' +
                escapeHtml(s.title) +
                (s.bangla_subtitle ? " — " + escapeHtml(s.bangla_subtitle) : "") +
                "</h3>" +
                (s.pdf_page
                  ? '<span class="page-badge">PDF p. ' +
                    escapeHtml(s.pdf_page) +
                    (s.book_page ? " &bull; Book p. " + escapeHtml(s.book_page) : "") +
                    "</span>"
                  : "") +
                "</div>" +
                renderBlocksWithPageMarkers(s.blocks, pageNotesMap, pageTracker) +
                renderAdditionalPyqsSection(s.id) +
                "</div>"
              );
            })
            .join("");

          return (
            '<details class="topic-section" id="' +
            escapeHtml(t.id) +
            '" open>' +
            '<summary class="topic-summary">' +
            '<h2 class="topic-summary-title">' +
            '<span class="topic-chevron">&#9656;</span>' +
            "<span>" +
            escapeHtml(t.title) +
            (t.bangla_subtitle ? " (" + escapeHtml(t.bangla_subtitle) + ")" : "") +
            "</span>" +
            "</h2>" +
            (t.pdf_page
              ? '<span class="page-badge">PDF p. ' +
                escapeHtml(t.pdf_page) +
                (t.book_page ? " &bull; Book p. " + escapeHtml(t.book_page) : "") +
                "</span>"
              : "") +
            "</summary>" +
            '<div class="topic-body">' +
            tBlocksHtml +
            subsHtml +
            renderAdditionalPyqsSection(t.id) +
            "</div>" +
            "</details>"
          );
        })
        .join("");

      const chHeading =
        ch.chapter_num === 0 ? ch.title : "Chapter " + ch.chapter_num + ": " + ch.title;
      const chPyqCount = getChapterPyqCount(ch.chapter_id);

      readingContainer.innerHTML =
        '<header class="chapter-header-card">' +
        '<div class="chapter-header-top">' +
        '<span class="page-badge">PDF Pages ' +
        escapeHtml(ch.pdf_page_range) +
        " &bull; Book Pages " +
        escapeHtml(ch.book_pages) +
        "</span>" +
        '<span class="page-badge">' +
        escapeHtml(ch.stats.questions) +
        " Questions &bull; " +
        escapeHtml(ch.stats.tables) +
        " Tables</span>" +
        (chPyqCount > 0
          ? '<span class="page-badge pyq-count-badge">+' +
            escapeHtml(chPyqCount) +
            " PYQs (2020–2026)</span>"
          : "") +
        "</div>" +
        '<h1 class="chapter-main-title">' +
        escapeHtml(chHeading) +
        "</h1>" +
        (ch.bangla_title
          ? '<p class="chapter-bn-subtitle">' + escapeHtml(ch.bangla_title) + "</p>"
          : "") +
        '<div class="chapter-toolbar">' +
        '<div class="toolbar-btns">' +
        '<button type="button" class="small-btn" id="expandAllTopicsBtn">Expand All Sections</button>' +
        '<button type="button" class="small-btn" id="collapseAllTopicsBtn">Collapse All Sections</button>' +
        "</div>" +
        '<button type="button" class="small-btn" data-go-view="home">&larr; All Chapters</button>' +
        "</div>" +
        "</header>" +
        topicsHtml +
        renderPagination(chapterId);

      // Scroll to anchor or top
      if (anchorId) {
        const target = document.getElementById(anchorId);
        if (target) {
          const parentDetails = target.closest("details.topic-section");
          if (parentDetails) parentDetails.open = true;
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    } catch (err) {
      readingContainer.innerHTML =
        '<div class="unreadable-card">Error loading chapter: ' +
        escapeHtml(err.message) +
        "</div>";
    }
  }

  // Routing
  function parseHash() {
    const raw = (window.location.hash || "#home").replace(/^#/, "");
    if (!raw || raw === "home") {
      return { view: "home", chapterId: null, anchorId: null };
    }
    if (raw === "full-index") {
      return { view: "full-index", chapterId: null, anchorId: null };
    }
    if (raw === "coverage") {
      return { view: "coverage", chapterId: null, anchorId: null };
    }
    const parts = raw.split("/");
    return {
      view: "chapter",
      chapterId: parts[0],
      anchorId: parts[1] || null,
    };
  }

  function handleRouteChange() {
    currentRoute = parseHash();
    if (currentRoute.view === "chapter" && currentRoute.chapterId) {
      expandedChapters.add(currentRoute.chapterId);
      renderSidebarTree(tocFilterInput.value);
      renderChapterView(currentRoute.chapterId, currentRoute.anchorId);
    } else if (currentRoute.view === "full-index") {
      renderSidebarTree(tocFilterInput.value);
      renderFullIndexView();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (currentRoute.view === "coverage") {
      renderSidebarTree(tocFilterInput.value);
      renderCoverageView();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else {
      renderSidebarTree(tocFilterInput.value);
      renderHomeView();
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function navigateTo(hash) {
    closeMobileSidebar();
    if (window.location.hash === hash) {
      handleRouteChange();
    } else {
      window.location.hash = hash;
    }
  }

  // Global Full-Book Search
  function performGlobalSearch(query) {
    const q = (query || "").trim();
    clearSearchBtn.classList.toggle("hidden", q.length === 0);
    if (q.length < 2) {
      searchDropdown.classList.add("hidden");
      searchDropdown.innerHTML = "";
      return;
    }

    const qLower = q.toLowerCase();
    const index = DATA.searchIndex || [];
    const results = [];

    for (let i = 0; i < index.length; i++) {
      const entry = index[i];
      const titleCombo = (
        (entry.chapter_title || "") +
        " " +
        (entry.topic_title || "") +
        " " +
        (entry.subtopic_title || "")
      ).toLowerCase();
      const bodyLower = (entry.text || "").toLowerCase();
      const pos = bodyLower.indexOf(qLower);

      if (pos !== -1 || titleCombo.includes(qLower)) {
        let score = 0;
        if ((entry.subtopic_title || "").toLowerCase().includes(qLower)) score += 30;
        if ((entry.topic_title || "").toLowerCase().includes(qLower)) score += 25;
        if ((entry.chapter_title || "").toLowerCase().includes(qLower)) score += 15;
        if (pos !== -1) score += 10;
        results.push({ entry, pos, score });
      }
    }

    const pyqMap = (DATA.additionalPyqs && DATA.additionalPyqs.byTargetId) || {};
    const chTitleById = {};
    ((DATA.manifest && DATA.manifest.chapters) || []).forEach((c) => {
      chTitleById[c.chapter_id] =
        c.chapter_num === 0 ? c.title : c.chapter_num + ". " + c.title;
    });

    Object.keys(pyqMap).forEach((tid) => {
      const arr = pyqMap[tid] || [];
      arr.forEach((item) => {
        const optsText = (item.options || []).map((o) => o.text).join(" ");
        const fullText =
          (item.exam_name || "") +
          " " +
          (item.year || "") +
          " " +
          (item.prompt || "") +
          " " +
          optsText +
          " " +
          (item.explanation_bn || "");
        const fullLower = fullText.toLowerCase();
        const pos = fullLower.indexOf(qLower);
        if (pos !== -1) {
          let score = 18;
          if ((item.prompt || "").toLowerCase().includes(qLower)) score += 20;
          if ((item.exam_name || "").toLowerCase().includes(qLower)) score += 15;
          results.push({
            entry: {
              chapter_id: item.chapter_id,
              anchor_id: item.id,
              chapter_title: chTitleById[item.chapter_id] || item.chapter_id,
              topic_title: item.exam_name + " (" + item.year + ")",
              subtopic_title: null,
              pdf_page: null,
              is_pyq: true,
              text: fullText,
            },
            pos,
            score,
          });
        }
      });
    });

    results.sort((a, b) => b.score - a.score);
    const top = results.slice(0, 35);

    if (top.length === 0) {
      searchDropdown.innerHTML =
        '<div class="search-empty">No matches found across the 305 PDF pages or 2020–2026 PYQs for "' +
        escapeHtml(q) +
        '".</div>';
      searchDropdown.classList.remove("hidden");
      return;
    }

    const html = top
      .map(({ entry, pos }) => {
        const rawText = entry.text || "";
        const start = pos > 45 ? pos - 45 : 0;
        const snippetRaw = rawText.slice(start, start + 145);
        const escapedSnippet = escapeHtml(snippetRaw);
        const safeQ = escapeHtml(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const highlighted = escapedSnippet.replace(
          new RegExp("(" + safeQ + ")", "ig"),
          "<mark>$1</mark>"
        );
        const trail =
          escapeHtml(entry.chapter_title) +
          " &rsaquo; " +
          escapeHtml(entry.topic_title || "") +
          (entry.subtopic_title ? " &rsaquo; " + escapeHtml(entry.subtopic_title) : "");
        const rightMeta = entry.is_pyq
          ? '<span class="pyq-search-tag">2020–2026 PYQ</span>'
          : "<span>PDF p. " + escapeHtml(entry.pdf_page || "") + "</span>";

        return (
          '<button type="button" class="search-result-item" data-ch="' +
          escapeHtml(entry.chapter_id) +
          '" data-anchor="' +
          escapeHtml(entry.anchor_id) +
          '">' +
          '<div class="search-result-meta">' +
          "<span>" +
          trail +
          "</span>" +
          rightMeta +
          "</div>" +
          '<div class="search-result-snippet">' +
          (start > 0 ? "&hellip;" : "") +
          highlighted +
          "&hellip;</div>" +
          "</button>"
        );
      })
      .join("");

    searchDropdown.innerHTML = html;
    searchDropdown.classList.remove("hidden");
  }

  // Event Listeners
  sidebarToggleBtn.addEventListener("click", toggleMobileSidebar);
  sidebarBackdrop.addEventListener("click", closeMobileSidebar);

  themeToggleBtn.addEventListener("click", function () {
    const cur = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  toggleSuppBtn.addEventListener("click", function () {
    const currentlyHidden = document.body.classList.contains("hide-supplementary");
    applySupp(currentlyHidden);
  });

  tocFilterInput.addEventListener("input", function () {
    renderSidebarTree(tocFilterInput.value);
  });

  sidebar.addEventListener("click", function (e) {
    const toggleBtn = e.target.closest("[data-toggle-ch]");
    if (toggleBtn) {
      const chid = toggleBtn.getAttribute("data-toggle-ch");
      if (expandedChapters.has(chid)) {
        expandedChapters.delete(chid);
      } else {
        expandedChapters.add(chid);
      }
      renderSidebarTree(tocFilterInput.value);
      return;
    }

    const navBtn = e.target.closest("[data-nav]");
    if (navBtn) {
      navigateTo("#" + navBtn.getAttribute("data-nav"));
      return;
    }

    const itemBtn = e.target.closest("[data-ch]");
    if (itemBtn) {
      const chid = itemBtn.getAttribute("data-ch");
      const anchor = itemBtn.getAttribute("data-anchor");
      expandedChapters.add(chid);
      navigateTo("#" + chid + (anchor ? "/" + anchor : ""));
    }
  });

  readingContainer.addEventListener("click", function (e) {
    const optBtn = e.target.closest(".q-option");
    if (optBtn) {
      const card = optBtn.closest(".question-card");
      if (card) {
        card.querySelectorAll(".q-option").forEach((btn) => {
          btn.classList.remove("is-selected", "is-correct", "is-wrong");
        });
        optBtn.classList.add("is-selected");
        if (optBtn.getAttribute("data-is-correct") === "true") {
          optBtn.classList.add("is-correct");
        } else {
          optBtn.classList.add("is-wrong");
        }
        card.querySelectorAll('.q-option[data-is-correct="true"]').forEach((rightBtn) => {
          rightBtn.classList.add("is-correct");
        });
        const panel = card.querySelector(".q-reveal-panel");
        if (panel) panel.classList.remove("hidden");
        const revealBtn = card.querySelector('[data-q-action="reveal"]');
        if (revealBtn) revealBtn.classList.add("hidden");
        card.classList.add("is-revealed");
      }
      return;
    }

    const qActionBtn = e.target.closest("[data-q-action]");
    if (qActionBtn) {
      const card = qActionBtn.closest(".question-card");
      const action = qActionBtn.getAttribute("data-q-action");
      if (card && action === "reveal") {
        card.querySelectorAll('.q-option[data-is-correct="true"]').forEach((rightBtn) => {
          rightBtn.classList.add("is-correct");
        });
        const panel = card.querySelector(".q-reveal-panel");
        if (panel) panel.classList.remove("hidden");
        qActionBtn.classList.add("hidden");
        card.classList.add("is-revealed");
      } else if (card && action === "reset") {
        card.querySelectorAll(".q-option").forEach((btn) => {
          btn.classList.remove("is-selected", "is-correct", "is-wrong");
        });
        const panel = card.querySelector(".q-reveal-panel");
        if (panel) panel.classList.add("hidden");
        const revealBtn = card.querySelector('[data-q-action="reveal"]');
        if (revealBtn) revealBtn.classList.remove("hidden");
        card.classList.remove("is-revealed");
      }
      return;
    }

    const openCh = e.target.closest("[data-open-ch]");
    if (openCh) {
      navigateTo("#" + openCh.getAttribute("data-open-ch"));
      return;
    }

    const goView = e.target.closest("[data-go-view]");
    if (goView) {
      navigateTo("#" + goView.getAttribute("data-go-view"));
      return;
    }

    if (e.target.id === "expandAllTopicsBtn") {
      readingContainer.querySelectorAll("details.topic-section").forEach((d) => {
        d.open = true;
      });
      return;
    }

    if (e.target.id === "collapseAllTopicsBtn") {
      readingContainer.querySelectorAll("details.topic-section").forEach((d) => {
        d.open = false;
      });
    }
  });

  globalSearchInput.addEventListener("input", function () {
    performGlobalSearch(globalSearchInput.value);
  });

  globalSearchInput.addEventListener("focus", function () {
    if (globalSearchInput.value.trim().length >= 2) {
      performGlobalSearch(globalSearchInput.value);
    }
  });

  clearSearchBtn.addEventListener("click", function () {
    globalSearchInput.value = "";
    performGlobalSearch("");
    globalSearchInput.focus();
  });

  searchDropdown.addEventListener("click", function (e) {
    const btn = e.target.closest(".search-result-item");
    if (!btn) return;
    const chid = btn.getAttribute("data-ch");
    const anchor = btn.getAttribute("data-anchor");
    searchDropdown.classList.add("hidden");
    navigateTo("#" + chid + (anchor ? "/" + anchor : ""));
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".header-search-wrap")) {
      searchDropdown.classList.add("hidden");
    }
  });

  document.addEventListener("keydown", function (e) {
    if (
      (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) &&
      document.activeElement !== globalSearchInput &&
      document.activeElement !== tocFilterInput
    ) {
      e.preventDefault();
      globalSearchInput.focus();
    } else if (e.key === "Escape") {
      searchDropdown.classList.add("hidden");
      closeMobileSidebar();
    }
  });

  window.addEventListener("scroll", function () {
    backToTopBtn.classList.toggle("hidden", window.scrollY < 450);
  });

  backToTopBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  window.addEventListener("hashchange", handleRouteChange);

  // Boot
  initPreferences();
  handleRouteChange();
})();
