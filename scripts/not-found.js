import { applyTranslations, resolveInitialLang } from "./i18n.js";

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return response.json();
}

async function initNotFound() {
  const lang = resolveInitialLang();
  try {
    const [i18n, profile] = await Promise.all([
      fetchJson("/data/i18n.json"),
      fetchJson("/data/profile.json"),
    ]);

    applyTranslations({ lang, i18n, profile });

    const staticFaFallback = document.querySelector('main p[lang="fa"][dir="rtl"]');
    if (staticFaFallback) {
      staticFaFallback.hidden = lang === "fa";
    }

    if (lang === "fa") {
      const backHomeLink = document.querySelector('a[data-i18n="notFound.backHome"]');
      if (backHomeLink) {
        backHomeLink.setAttribute("href", "/?lang=fa");
      }
      const viewProjectsLink = document.querySelector('a[data-i18n="notFound.viewProjects"]');
      if (viewProjectsLink) {
        viewProjectsLink.setAttribute("href", "/?lang=fa#projects");
      }
      const brandLink = document.querySelector("a.site-brand");
      if (brandLink) {
        brandLink.setAttribute("href", "/?lang=fa");
      }
    }
  } catch (err) {
    console.warn("Failed to hydrate 404 translations:", err);
  }
}

initNotFound();
