/* Folio theme interactions: theme switch, mobile menus, on-page TOC,
   reading progress, code copy buttons and the page-source dialog. */
(function () {
  "use strict";

  var root = document.documentElement;
  var header = document.getElementById("siteHeader");
  var lang = root.lang === "ru" ? "ru" : "en";
  var labels =
    lang === "ru"
      ? { copy: "Копировать", copied: "Скопировано", toc: "На этой странице" }
      : { copy: "Copy", copied: "Copied", toc: "On this page" };

  /* ---------- Light / dark theme ---------- */

  var themeToggle = document.querySelector("[data-theme-toggle]");
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("folio-theme", next);
      } catch (e) {
        /* storage is optional */
      }
    });
  }

  /* ---------- Mobile navigation and sidebar ---------- */

  var menuToggle = document.querySelector("[data-menu-toggle]");
  function setMenu(open) {
    if (!header || !menuToggle) return;
    header.classList.toggle("nav-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
  }

  if (menuToggle) {
    menuToggle.addEventListener("click", function () {
      setMenu(!header.classList.contains("nav-open"));
    });
  }

  var sidebarToggles = document.querySelectorAll("[data-sidebar-toggle]");
  function setSidebar(open) {
    document.body.classList.toggle("sidebar-open", open);
    sidebarToggles.forEach(function (button) {
      button.setAttribute("aria-expanded", String(open));
    });
  }

  sidebarToggles.forEach(function (button) {
    button.addEventListener("click", function () {
      setSidebar(!document.body.classList.contains("sidebar-open"));
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (document.body.classList.contains("sidebar-open")) setSidebar(false);
    if (header && header.classList.contains("nav-open")) setMenu(false);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!(target instanceof Element)) return;

    if (
      document.body.classList.contains("sidebar-open") &&
      !target.closest(".docs-sidebar") &&
      !target.closest("[data-sidebar-toggle]")
    ) {
      setSidebar(false);
    }

    if (
      header &&
      header.classList.contains("nav-open") &&
      !target.closest(".site-header")
    ) {
      setMenu(false);
    }

    if (target.closest(".docs-sidebar a")) setSidebar(false);
  });

  /* ---------- On-page table of contents ---------- */

  var article = document.querySelector(".article-content");
  var tocAside = document.getElementById("pageToc");
  var tocNav = document.getElementById("pageTocNav");
  var headings = [];
  var tocEntries = [];

  if (article && tocAside && tocNav) {
    headings = Array.prototype.slice.call(
      article.querySelectorAll("h2, h3, h4")
    );
    headings = headings.filter(function (heading) {
      return heading.textContent.trim().length > 0;
    });

    if (headings.length) {
      var usedIds = {};
      var list = document.createElement("ul");
      list.className = "toc-list";

      function slugify(text) {
        var slug = text
          .toLowerCase()
          .trim()
          .replace(/[^\p{L}\p{N}]+/gu, "-")
          .replace(/^-+|-+$/g, "");
        return slug || "section";
      }

      headings.forEach(function (heading) {
        if (!heading.id) {
          var base = slugify(heading.textContent);
          var count = usedIds[base] || 0;
          usedIds[base] = count + 1;
          heading.id = count ? base + "-" + (count + 1) : base;
        }

        var item = document.createElement("li");
        item.className = "toc-item";
        var link = document.createElement("a");
        link.className =
          "toc-link depth-" + heading.tagName.toLowerCase().slice(1);
        link.href = "#" + heading.id;
        link.textContent = heading.textContent.trim();
        item.appendChild(link);
        list.appendChild(item);
        tocEntries.push({ heading: heading, link: link });
      });

      tocNav.appendChild(list);
      tocAside.hidden = false;
      var shell = document.querySelector(".page-shell");
      if (shell) shell.classList.add("has-toc");

      var setActive = function (id) {
        tocEntries.forEach(function (entry) {
          entry.link.classList.toggle("is-active", entry.heading.id === id);
        });
      };

      var updateToc = function () {
        if (!tocEntries.length) return;
        var offset = (header ? header.offsetHeight : 0) + 28;
        var current = tocEntries[0].heading.id;
        for (var i = 0; i < tocEntries.length; i++) {
          if (tocEntries[i].heading.getBoundingClientRect().top <= offset) {
            current = tocEntries[i].heading.id;
          } else {
            break;
          }
        }
        setActive(current);
      };

      var tocTicking = false;
      var requestTocUpdate = function () {
        if (tocTicking) return;
        tocTicking = true;
        window.requestAnimationFrame(function () {
          tocTicking = false;
          updateToc();
        });
      };

      window.addEventListener("scroll", requestTocUpdate, { passive: true });
      window.addEventListener("resize", requestTocUpdate);
      updateToc();
    }
  }

  /* ---------- Reading progress ---------- */

  var progress = document.getElementById("readingProgress");
  if (progress) {
    var updateProgress = function () {
      var max = root.scrollHeight - window.innerHeight;
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progress.style.width = (ratio * 100).toFixed(2) + "%";
      progress.classList.toggle("is-visible", window.scrollY > 40 && ratio > 0);
    };
    var progressTicking = false;
    var requestProgress = function () {
      if (progressTicking) return;
      progressTicking = true;
      window.requestAnimationFrame(function () {
        progressTicking = false;
        updateProgress();
      });
    };
    window.addEventListener("scroll", requestProgress, { passive: true });
    window.addEventListener("resize", requestProgress);
    updateProgress();
  }

  /* ---------- Copy buttons for code blocks ---------- */

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      document.execCommand("copy");
    } catch (e) {
      /* nothing else we can do */
    }
    document.body.removeChild(area);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        fallbackCopy(text);
      });
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  if (article) {
    var pres = article.querySelectorAll("pre");
    pres.forEach(function (pre) {
      if (pre.classList.contains("mermaid")) return;
      var code = pre.querySelector("code");
      if (!code) return;

      var button = document.createElement("button");
      button.type = "button";
      button.className = "copy-button";
      button.textContent = labels.copy;
      pre.appendChild(button);

      var resetTimer;
      button.addEventListener("click", function () {
        copyText(code.innerText).then(function () {
          button.textContent = labels.copied;
          window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(function () {
            button.textContent = labels.copy;
          }, 1600);
        });
      });
    });
  }

  /* ---------- Page source dialog ---------- */

  var sourceButton = document.getElementById("viewSourceBtn");
  var sourceDialog = document.getElementById("viewSource");
  if (sourceButton && sourceDialog) {
    var openSource = function () {
      if (typeof sourceDialog.showModal === "function") {
        if (!sourceDialog.open) sourceDialog.showModal();
      } else {
        sourceDialog.setAttribute("open", "");
      }
    };
    var closeSource = function () {
      if (typeof sourceDialog.close === "function") {
        if (sourceDialog.open) sourceDialog.close();
      } else {
        sourceDialog.removeAttribute("open");
      }
    };

    sourceButton.addEventListener("click", openSource);
    sourceDialog.querySelectorAll("[data-close-source]").forEach(function (button) {
      button.addEventListener("click", closeSource);
    });
    sourceDialog.addEventListener("click", function (event) {
      if (event.target === sourceDialog) closeSource();
    });
  }
})();
