/**
 * ============================================================================
 * PORTFOLIO APPLICATION — MODULAR LOADER & GLOBAL INTERACTIONS
 * ============================================================================
 * Pure Vanilla JavaScript (ES6+)
 * Compatible with VS Code Live Server and GitHub Pages (including subdirectories).
 *
 * Responsibilities:
 *  1. Sequential loading of modular HTML fragments and section CSS files
 *  2. Duplicate stylesheet and duplicate HTML insertion prevention
 *  3. Accessible mobile navigation via event delegation
 *  4. Smooth same-page anchor navigation and post-load deep-link resolution
 *  5. Delegated Back-to-Top interaction
 * ============================================================================
 */

(() => {
  "use strict";

  /* --------------------------------------------------------------------------
     1. Configurable Section Registry
     Order: Header -> Hero -> Selected Work -> Design System Spotlight ->
            Design System Showcase -> Process -> About -> Testimonials -> Contact
     -------------------------------------------------------------------------- */
  const SECTION_REGISTRY = [
    {
      id: "section-01-header",
      html: "./sections/section-01-header.html",
      css: "./styles/section-01-header.css",
      target: "#site-header",
    },
    {
      id: "section-02-hero",
      html: "./sections/section-02-hero.html",
      css: "./styles/section-02-hero.css",
      target: "#main-content",
    },
    {
      id: "section-03-selected-work",
      html: "./sections/section-03-selected-work.html",
      css: "./styles/section-03-selected-work.css",
      target: "#main-content",
    },
    {
      id: "section-04-design-system",
      html: "./sections/section-04-design-system.html",
      css: "./styles/section-04-design-system.css",
      target: "#main-content",
    },
    {
      id: "section-05-showcase",
      html: "./sections/section-05-showcase.html",
      css: "./styles/section-05-showcase.css",
      target: "#main-content",
    },
    {
      id: "section-06-process",
      html: "./sections/section-06-process.html",
      css: "./styles/section-06-process.css",
      target: "#main-content",
    },
    {
      id: "section-07-about",
      html: "./sections/section-07-about.html",
      css: "./styles/section-07-about.css",
      target: "#main-content",
    },
    {
      id: "section-08-testimonials",
      html: "./sections/section-08-testimonials.html",
      css: "./styles/section-08-testimonials.css",
      target: "#main-content",
    },
    {
      id: "section-09-contact",
      html: "./sections/section-09-contact.html",
      css: "./styles/section-09-contact.css",
      target: "#main-content",
    },
  ];

  /* --------------------------------------------------------------------------
     2. Shared Configuration & Selectors
     Supports primary data attributes (data-menu-toggle, data-navigation,
     data-menu-close) alongside existing header attributes (data-nav-toggle,
     data-nav-menu) for seamless compatibility across all pages.
     -------------------------------------------------------------------------- */
  const SELECTORS = Object.freeze({
    menuToggle: "[data-menu-toggle], [data-nav-toggle]",
    navigation: "[data-navigation], [data-nav-menu]",
    menuClose: "[data-menu-close]",
    backToTop: "[data-back-to-top]",
    anchorLink: 'a[href*="#"]',
  });

  const CONFIG = Object.freeze({
    desktopBreakpoint: "(min-width: 769px)",
    backToTopScrollOffset: 400,
    navOpenBodyClass: "is-nav-open",
  });

  /* --------------------------------------------------------------------------
     3. Internal Module State
     -------------------------------------------------------------------------- */
  const stylesheetPromises = new Map();
  const loadedSections = new Set();
  let interactionsBound = false;

  /* --------------------------------------------------------------------------
     4. Path, Environment & Motion Utilities
     -------------------------------------------------------------------------- */
  function isRootRelativePath(path) {
    return typeof path === "string" && path.startsWith("/");
  }

  function resolveRelativeUrl(relativePath) {
    return new URL(relativePath, document.baseURI).href;
  }

  function normalizePathname(pathname) {
    return pathname.replace(/\/index\.html$/i, "/");
  }

  function isSamePageUrl(targetUrl) {
    return (
      targetUrl.origin === window.location.origin &&
      normalizePathname(targetUrl.pathname) === normalizePathname(window.location.pathname) &&
      targetUrl.search === window.location.search
    );
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function getScrollBehavior() {
    return prefersReducedMotion() ? "auto" : "smooth";
  }

  function getPageType() {
    return document.body?.dataset.page || "home";
  }

  function hasSectionInDom(sectionId) {
    return Array.from(document.querySelectorAll("[data-section-id]")).some(
      (element) => element.getAttribute("data-section-id") === sectionId
    );
  }

  /* --------------------------------------------------------------------------
     5. Reusable Stylesheet Loader
     -------------------------------------------------------------------------- */
  function indexExistingStylesheets() {
    const existingLinks = document.querySelectorAll('link[rel="stylesheet"][href]');

    existingLinks.forEach((link) => {
      const href = link.getAttribute("href");
      if (!href) {
        return;
      }

      try {
        const resolvedUrl = resolveRelativeUrl(href);
        if (!stylesheetPromises.has(resolvedUrl)) {
          stylesheetPromises.set(resolvedUrl, Promise.resolve(true));
        }
      } catch (error) {
        console.warn(`[CSS Loader] Skipping invalid stylesheet href "${href}".`, error);
      }
    });
  }

  function loadStylesheet(href, sectionId = "shared") {
    if (!href) {
      return Promise.resolve(true);
    }

    if (isRootRelativePath(href)) {
      console.warn(
        `[CSS Loader] Root-relative path "${href}" detected for "${sectionId}". Use a relative path (e.g., "./styles/...") for GitHub Pages subdirectory compatibility.`
      );
    }

    let resolvedUrl;
    try {
      resolvedUrl = resolveRelativeUrl(href);
    } catch (error) {
      console.error(`[CSS Loader] Invalid stylesheet path "${href}" for "${sectionId}".`, error);
      return Promise.resolve(false);
    }

    // Prevent duplicate stylesheet requests or duplicate <link> elements
    if (stylesheetPromises.has(resolvedUrl)) {
      return stylesheetPromises.get(resolvedUrl);
    }

    const loadPromise = new Promise((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      link.dataset.sectionCss = sectionId;

      link.addEventListener(
        "load",
        () => {
          resolve(true);
        },
        { once: true }
      );

      link.addEventListener(
        "error",
        () => {
          console.error(
            `[CSS Loader] Failed to load stylesheet "${href}" for section "${sectionId}". Verify the relative file path and filename.`
          );
          resolve(false);
        },
        { once: true }
      );

      document.head.appendChild(link);
    });

    stylesheetPromises.set(resolvedUrl, loadPromise);
    return loadPromise;
  }

  /* --------------------------------------------------------------------------
     6. Modular HTML Fragment Loader
     -------------------------------------------------------------------------- */
  function validateSectionEntry(entry) {
    if (!entry || typeof entry !== "object") {
      console.error("[Section Loader] Invalid registry entry: expected an object.", entry);
      return false;
    }

    const { id, html, target } = entry;
    if (!id || !html || !target) {
      console.error(
        "[Section Loader] Incomplete registry entry. Each item requires id, html, and target.",
        entry
      );
      return false;
    }

    if (isRootRelativePath(html)) {
      console.warn(
        `[Section Loader] Root-relative path "${html}" detected for "${id}". Use a relative path (e.g., "./sections/...") for GitHub Pages compatibility.`
      );
    }

    return true;
  }

  async function fetchHtmlFragment(htmlPath, sectionId) {
    const response = await fetch(htmlPath, {
      method: "GET",
      headers: { Accept: "text/html" },
    });

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} (${response.statusText || "Request failed"}) while fetching "${htmlPath}" for "${sectionId}".`
      );
    }

    const markup = await response.text();
    if (!markup.trim()) {
      throw new Error(`Received empty HTML fragment from "${htmlPath}" for "${sectionId}".`);
    }

    return markup;
  }

  function insertHtmlFragment(mountPoint, markup, sectionId) {
    const template = document.createElement("template");
    template.innerHTML = markup.trim();

    const fragmentElements = Array.from(template.content.children);
    if (fragmentElements.length === 0) {
      console.warn(
        `[Section Loader] HTML fragment for "${sectionId}" contained no element nodes to insert.`
      );
      return false;
    }

    fragmentElements.forEach((element) => {
      if (!element.hasAttribute("data-section-id")) {
        element.setAttribute("data-section-id", sectionId);
      }
    });

    mountPoint.appendChild(template.content);
    return hasSectionInDom(sectionId);
  }

  async function loadSection(entry) {
    if (!validateSectionEntry(entry)) {
      return { id: entry?.id || "unknown", loaded: false, skipped: false };
    }

    const { id, html, css, target } = entry;

    // Prevent duplicate HTML insertion
    if (loadedSections.has(id) || hasSectionInDom(id)) {
      loadedSections.add(id);
      return { id, loaded: true, skipped: true };
    }

    const mountPoint = document.querySelector(target);
    if (!mountPoint) {
      console.error(
        `[Section Loader] Target mount point "${target}" not found in the DOM for section "${id}".`
      );
      return { id, loaded: false, skipped: false };
    }

    try {
      // Append stylesheet first so CSS cascade order mirrors registry order,
      // while fetching HTML in parallel for fast sequential mounting.
      const stylesheetTask = loadStylesheet(css, id);
      const htmlTask = fetchHtmlFragment(html, id);

      const [markup] = await Promise.all([htmlTask, stylesheetTask]);
      const inserted = insertHtmlFragment(mountPoint, markup, id);

      if (!inserted) {
        console.error(
          `[Section Loader] Verification failed: section "${id}" was not confirmed in "${target}".`
        );
        return { id, loaded: false, skipped: false };
      }

      loadedSections.add(id);
      return { id, loaded: true, skipped: false };
    } catch (error) {
      const protocolHint =
        window.location.protocol === "file:"
          ? " Detected file:// protocol. Serve this project with VS Code Live Server or GitHub Pages."
          : "";

      console.error(
        `[Section Loader] Could not load section "${id}" from "${html}".${protocolHint}`,
        error
      );
      return { id, loaded: false, skipped: false };
    }
  }

  async function loadRegisteredSections(registry) {
    const summary = {
      loaded: [],
      failed: [],
    };

    if (!Array.isArray(registry) || registry.length === 0) {
      return summary;
    }

    // Sequential loop guarantees deterministic DOM and stylesheet order.
    for (const entry of registry) {
      const result = await loadSection(entry);
      if (result.loaded) {
        summary.loaded.push(result.id);
      } else {
        summary.failed.push(result.id);
      }
    }

    return summary;
  }

  /* --------------------------------------------------------------------------
     7. Mobile Navigation Controls (Delegated & Accessible)
     -------------------------------------------------------------------------- */
  function getNavigationElements() {
    const toggle = document.querySelector(SELECTORS.menuToggle);
    if (!toggle) {
      return { toggle: null, navigation: null };
    }

    const controlledId = toggle.getAttribute("aria-controls");
    const navigation =
      (controlledId && document.getElementById(controlledId)) ||
      document.querySelector(SELECTORS.navigation);

    return { toggle, navigation };
  }

  function isMobileMenuOpen() {
    const { toggle, navigation } = getNavigationElements();
    if (!toggle || !navigation) {
      return false;
    }

    return (
      toggle.getAttribute("aria-expanded") === "true" ||
      navigation.getAttribute("data-open") === "true"
    );
  }

  function setMobileMenuState(isOpen, { restoreFocus = false } = {}) {
    const { toggle, navigation } = getNavigationElements();
    if (!toggle || !navigation) {
      return;
    }

    const stateValue = String(Boolean(isOpen));
    toggle.setAttribute("aria-expanded", stateValue);
    navigation.setAttribute("data-open", stateValue);
    document.body.classList.toggle(CONFIG.navOpenBodyClass, Boolean(isOpen));

    if (!isOpen && restoreFocus) {
      toggle.focus();
    }
  }

  function openMobileMenu() {
    setMobileMenuState(true);
  }

  function closeMobileMenu(options = {}) {
    if (isMobileMenuOpen()) {
      setMobileMenuState(false, options);
    }
  }

  function toggleMobileMenu() {
    if (isMobileMenuOpen()) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  }

  /* --------------------------------------------------------------------------
     8. Smooth Anchor Navigation & Focus Management
     -------------------------------------------------------------------------- */
  function moveFocusToTarget(targetElement) {
    if (!targetElement) {
      return;
    }

    const hadTabIndex = targetElement.hasAttribute("tabindex");
    if (!hadTabIndex) {
      targetElement.setAttribute("tabindex", "-1");
    }

    targetElement.focus({ preventScroll: true });

    if (!hadTabIndex) {
      targetElement.addEventListener(
        "blur",
        () => {
          targetElement.removeAttribute("tabindex");
        },
        { once: true }
      );
    }
  }

  function scrollToHashTarget(hash, { updateHistory = true, moveFocus = true } = {}) {
    if (!hash || hash === "#") {
      return false;
    }

    let targetId;
    try {
      targetId = decodeURIComponent(hash.slice(1));
    } catch {
      return false;
    }

    if (!targetId) {
      return false;
    }

    const targetElement = document.getElementById(targetId);
    if (!targetElement) {
      return false;
    }

    targetElement.scrollIntoView({
      behavior: getScrollBehavior(),
      block: "start",
    });

    if (updateHistory && window.location.hash !== hash) {
      history.pushState(null, "", hash);
    }

    if (moveFocus) {
      moveFocusToTarget(targetElement);
    }

    return true;
  }

  /* --------------------------------------------------------------------------
     9. Back to Top Interaction
     -------------------------------------------------------------------------- */
  function scrollToPageTop() {
    window.scrollTo({
      top: 0,
      behavior: getScrollBehavior(),
    });

    if (window.location.hash) {
      const cleanUrl = `${window.location.pathname}${window.location.search}`;
      history.pushState(null, "", cleanUrl);
    }
  }

  function updateBackToTopState() {
    const triggers = document.querySelectorAll(SELECTORS.backToTop);
    if (triggers.length === 0) {
      return;
    }

    const isVisible = window.scrollY > CONFIG.backToTopScrollOffset;
    triggers.forEach((trigger) => {
      trigger.setAttribute("data-visible", String(isVisible));
    });
  }

  /* --------------------------------------------------------------------------
     10. Shared Delegated Event Handlers
     -------------------------------------------------------------------------- */
  function handleDocumentClick(event) {
    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    // 1. Mobile navigation toggle button
    const toggleTrigger = target.closest(SELECTORS.menuToggle);
    if (toggleTrigger) {
      event.preventDefault();
      toggleMobileMenu();
      return;
    }

    // 2. Explicit mobile navigation close control
    const closeTrigger = target.closest(SELECTORS.menuClose);
    if (closeTrigger) {
      event.preventDefault();
      closeMobileMenu({ restoreFocus: true });
      return;
    }

    // 3. Back to Top trigger (delegated for static or dynamically loaded footers)
    const backToTopTrigger = target.closest(SELECTORS.backToTop);
    if (backToTopTrigger) {
      event.preventDefault();
      closeMobileMenu();
      scrollToPageTop();
      return;
    }

    // 4. Navigation link clicked inside mobile menu
    const navContainer = target.closest(SELECTORS.navigation);
    if (navContainer && target.closest("a[href]")) {
      closeMobileMenu();
    }

    // 5. Click outside open mobile menu
    if (isMobileMenuOpen()) {
      const { toggle, navigation } = getNavigationElements();
      const insideNavigation = navigation ? navigation.contains(target) : false;
      const insideToggle = toggle ? toggle.contains(target) : false;

      if (!insideNavigation && !insideToggle) {
        closeMobileMenu();
      }
    }

    // 6. Smooth same-page anchor navigation (e.g., #work, #about, #contact)
    const anchor = target.closest(SELECTORS.anchorLink);
    if (anchor) {
      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref === "#") {
        return;
      }

      let linkUrl;
      try {
        linkUrl = new URL(anchor.href, document.baseURI);
      } catch {
        return;
      }

      if (isSamePageUrl(linkUrl) && linkUrl.hash) {
        const didScroll = scrollToHashTarget(linkUrl.hash, {
          updateHistory: true,
          moveFocus: true,
        });

        if (didScroll) {
          event.preventDefault();
        }
      }
    }
  }

  function handleDocumentKeydown(event) {
    if (event.key === "Escape" && isMobileMenuOpen()) {
      event.preventDefault();
      closeMobileMenu({ restoreFocus: true });
    }
  }

  function handleDocumentFocusIn(event) {
    if (!isMobileMenuOpen()) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) {
      return;
    }

    const { toggle, navigation } = getNavigationElements();
    const insideNavigation = navigation ? navigation.contains(target) : false;
    const insideToggle = toggle ? toggle.contains(target) : false;

    if (!insideNavigation && !insideToggle) {
      closeMobileMenu();
    }
  }

  function handleHashChange() {
    if (window.location.hash) {
      scrollToHashTarget(window.location.hash, {
        updateHistory: false,
        moveFocus: true,
      });
    }
  }

  function initSharedInteractions() {
    if (interactionsBound) {
      return;
    }
    interactionsBound = true;

    document.addEventListener("click", handleDocumentClick);
    document.addEventListener("keydown", handleDocumentKeydown);
    document.addEventListener("focusin", handleDocumentFocusIn);
    window.addEventListener("hashchange", handleHashChange);

    // Ensure mobile menu resets cleanly when viewport expands to desktop
    const desktopMedia = window.matchMedia(CONFIG.desktopBreakpoint);
    const handleBreakpointChange = (event) => {
      if (event.matches) {
        closeMobileMenu();
      }
    };

    if (typeof desktopMedia.addEventListener === "function") {
      desktopMedia.addEventListener("change", handleBreakpointChange);
    } else if (typeof desktopMedia.addListener === "function") {
      desktopMedia.addListener(handleBreakpointChange);
    }

    // Throttled passive scroll listener for Back-to-Top state hooks
    let isTicking = false;
    window.addEventListener(
      "scroll",
      () => {
        if (!isTicking) {
          isTicking = true;
          window.requestAnimationFrame(() => {
            updateBackToTopState();
            isTicking = false;
          });
        }
      },
      { passive: true }
    );

    updateBackToTopState();
  }

  /* --------------------------------------------------------------------------
     11. Application Initialization Flow
     -------------------------------------------------------------------------- */
  async function initPortfolio() {
    if (window.location.protocol === "file:") {
      console.warn(
        "[Portfolio] Running from file:// blocks Fetch API section loading in most browsers. Open with VS Code Live Server or deploy via GitHub Pages."
      );
    }

    indexExistingStylesheets();

    const pageType = getPageType();
    let loadSummary = { loaded: [], failed: [] };

    // Load homepage modular sections only on the homepage (skip on static case-study.html)
    if (pageType === "home") {
      loadSummary = await loadRegisteredSections(SECTION_REGISTRY);

      if (loadSummary.failed.length > 0) {
        console.warn(
          `[Portfolio] Loaded ${loadSummary.loaded.length}/${SECTION_REGISTRY.length} sections. Failed sections: ${loadSummary.failed.join(", ")}.`
        );
      }
    }

    // Initialize shared delegated interactions after DOM sections are mounted
    initSharedInteractions();

    // Resolve deep-linked anchor URLs (e.g., ./index.html#work) after dynamic insertion
    if (window.location.hash) {
      window.requestAnimationFrame(() => {
        scrollToHashTarget(window.location.hash, {
          updateHistory: false,
          moveFocus: false,
        });
      });
    }

    document.dispatchEvent(
      new CustomEvent("portfolio:ready", {
        detail: {
          page: pageType,
          loadedSections: loadSummary.loaded,
          failedSections: loadSummary.failed,
        },
      })
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPortfolio, { once: true });
  } else {
    initPortfolio();
  }
})();