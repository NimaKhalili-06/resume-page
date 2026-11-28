const STORAGE_KEY = "nk-lang";
const VALID_LANGS = new Set(["en", "fa"]);
const PERSIAN_RE = /[\u0600-\u06FF]/;
const HAS_ASCII_LETTER_RE = /[A-Za-z]/;
const LTR_TOKEN_RE =
  /(?:https?:\/\/[^\s<>()"'،؛«»]*[A-Za-z0-9_/#-]|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|@[A-Za-z0-9_.-]*[A-Za-z0-9_-]|\+\d[\d\s-]{5,}\d|(?:(?<=^|[\s(\["'«])\.)?[A-Za-z][A-Za-z0-9+#]*(?:(?:[._:/+#-]|'\s*|\s+vs\.\s+|,\s+|\s+&\s+|\s+)[A-Za-z0-9+#]+)*)/g;

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}

function getByPath(obj, dotPath) {
  if (!obj || typeof dotPath !== "string") return undefined;
  let cur = obj;
  for (const part of dotPath.split(".")) {
    if (cur == null || typeof cur !== "object" || !(part in cur)) {
      return undefined;
    }
    cur = cur[part];
  }
  return cur;
}

function sanitizeUrl(raw, allowedProtocols) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (!allowedProtocols.includes(parsed.protocol)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function sanitizeResumeHref(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/Nima_Khalili_Resume_FA\.pdf/i.test(trimmed)) return null;
  if (trimmed.startsWith("https://")) {
    return sanitizeUrl(trimmed, ["https:"]);
  }
  if (
    trimmed.startsWith("./assets/docs/") &&
    !trimmed.includes("..") &&
    !trimmed.includes("\\") &&
    !/%2e/i.test(trimmed) &&
    /^\.\/assets\/docs\/[A-Za-z0-9_.-]+\.pdf$/.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

export function applyBidiAttributes(el, text) {
  if (typeof text === "string" && text.trim() && !PERSIAN_RE.test(text)) {
    el.setAttribute("dir", "ltr");
    if (HAS_ASCII_LETTER_RE.test(text)) {
      el.setAttribute("lang", "en");
    } else {
      el.removeAttribute("lang");
    }
  } else {
    el.removeAttribute("dir");
    el.removeAttribute("lang");
  }
}

export function setBidiTextContent(el, rawText, { wrapMixedInSpan = false } = {}) {
  const text = typeof rawText === "string" ? rawText : "";
  if (!text || !PERSIAN_RE.test(text)) {
    applyBidiAttributes(el, text);
    el.textContent = text;
    return;
  }

  el.removeAttribute("dir");
  el.removeAttribute("lang");

  LTR_TOKEN_RE.lastIndex = 0;
  const parts = [];
  let lastIndex = 0;
  let hasLtrToken = false;
  let match;

  while ((match = LTR_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    const span = document.createElement("span");
    span.setAttribute("dir", "ltr");
    if (HAS_ASCII_LETTER_RE.test(token)) {
      span.setAttribute("lang", "en");
    }
    span.textContent = token;
    parts.push(span);
    hasLtrToken = true;
    lastIndex = match.index + token.length;
  }

  if (!hasLtrToken) {
    el.textContent = text;
    return;
  }

  if (lastIndex < text.length) {
    parts.push(document.createTextNode(text.slice(lastIndex)));
  }

  if (wrapMixedInSpan) {
    const wrapper = document.createElement("span");
    let wrapperClass = "btn__label";
    if (el.classList?.contains("badge")) {
      wrapperClass = "badge__label";
    } else if (el.classList?.contains("tag")) {
      wrapperClass = "tag__label";
    }
    wrapper.className = wrapperClass;
    wrapper.append(...parts);
    el.replaceChildren(wrapper);
  } else {
    el.replaceChildren(...parts);
  }
}

export function resolveInitialLang() {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get("lang")?.trim().toLowerCase();
    if (urlLang && VALID_LANGS.has(urlLang)) {
      writeStorage(STORAGE_KEY, urlLang);
      return urlLang;
    }
  } catch {
    // Ignore malformed URL edge cases.
  }

  const stored = readStorage(STORAGE_KEY)?.trim().toLowerCase();
  if (stored && VALID_LANGS.has(stored)) {
    return stored;
  }
  return "en";
}

function syncUrlLang(lang) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("lang", lang);
    window.history.replaceState(null, "", url.toString());
  } catch {
    // Ignore history API errors in restricted contexts.
  }
}

function createTextListItem(text) {
  const li = document.createElement("li");
  setBidiTextContent(li, text);
  return li;
}

function updateProfileSection(profile, lang) {
  if (!profile) return;

  for (const el of document.querySelectorAll("[data-profile-field]")) {
    const raw = getByPath(profile, el.dataset.profileField);
    if (raw && typeof raw === "object" && typeof raw[lang] === "string") {
      setBidiTextContent(el, raw[lang]);
    } else if (typeof raw === "string") {
      setBidiTextContent(el, raw);
    }
  }

  // Direct & external contact links
  const contacts = profile.contacts;
  if (contacts) {
    const emailLink = document.querySelector('#contact a[href^="mailto:"]');
    const safeEmailHref = sanitizeUrl(contacts.emailHref, ["mailto:"]);
    if (emailLink && safeEmailHref) {
      emailLink.setAttribute("href", safeEmailHref);
      emailLink.textContent = contacts.email;
      emailLink.setAttribute("dir", "ltr");
      emailLink.setAttribute("lang", "en");
    }
    const emailCopyBtn = document.querySelector('[data-copy-kind="email"]');
    if (emailCopyBtn && typeof contacts.email === "string") {
      emailCopyBtn.dataset.copyValue = contacts.email;
    }

    const phoneLink = document.querySelector('#contact a[href^="tel:"]');
    const safePhoneHref = sanitizeUrl(contacts.phoneHref, ["tel:"]);
    if (phoneLink && safePhoneHref) {
      phoneLink.setAttribute("href", safePhoneHref);
      phoneLink.textContent = contacts.phone;
      phoneLink.setAttribute("dir", "ltr");
    }
    const phoneCopyBtn = document.querySelector('[data-copy-kind="phone"]');
    if (phoneCopyBtn && typeof contacts.phone === "string") {
      phoneCopyBtn.dataset.copyValue = contacts.phone;
    }

    const externalMappings = [
      { key: "github", display: "githubDisplay", selector: '#contact a[data-contact-key="github"], #contact a[href*="github.com"]' },
      { key: "linkedin", display: "linkedinDisplay", selector: '#contact a[data-contact-key="linkedin"], #contact a[href*="linkedin.com"]' },
      { key: "telegram", display: "telegramHandle", selector: '#contact a[data-contact-key="telegram"], #contact a[href*="t.me"]' },
      { key: "website", display: "websiteDisplay", selector: '#contact a[data-contact-key="website"], #contact a[href*="nimakhalili.ir"]' },
    ];
    for (const item of externalMappings) {
      const linkEl = document.querySelector(item.selector);
      const safeUrl = sanitizeUrl(contacts[item.key], ["https:", "http:"]);
      if (linkEl && safeUrl) {
        linkEl.dataset.contactKey = item.key;
        linkEl.setAttribute("href", safeUrl);
        linkEl.setAttribute("target", "_blank");
        linkEl.setAttribute("rel", "noopener noreferrer");
        linkEl.setAttribute("dir", "ltr");
        linkEl.setAttribute("lang", "en");
        if (typeof contacts[item.display] === "string") {
          linkEl.textContent = contacts[item.display];
        }
      }
    }
  }

  // Resume download links
  if (profile.resumeDocs) {
    const resumeMap = [
      { selector: 'a[data-i18n="actions.downloadResumeEn"]', doc: profile.resumeDocs.en },
      { selector: 'a[data-i18n="actions.downloadResumeFa"]', doc: profile.resumeDocs.fa },
    ];
    for (const { selector, doc } of resumeMap) {
      if (!doc) continue;
      const safeHref = sanitizeResumeHref(doc.href);
      for (const anchor of document.querySelectorAll(selector)) {
        if (safeHref) {
          anchor.setAttribute("href", safeHref);
          if (typeof doc.filename === "string") {
            const fname = doc.filename.trim();
            if (
              fname &&
              !/Nima_Khalili_Resume_FA\.pdf/i.test(fname) &&
              !/[\\/]/.test(fname) &&
              !fname.includes("..")
            ) {
              anchor.setAttribute("download", fname);
            }
          }
        }
        if (doc.label && typeof doc.label[lang] === "string") {
          setBidiTextContent(anchor, doc.label[lang], {
            wrapMixedInSpan: anchor.classList.contains("btn"),
          });
        }
      }
    }
  }

  // Education timeline
  if (Array.isArray(profile.education)) {
    for (const edu of profile.education) {
      const card = document.querySelector(`article[data-edu-id="${CSS.escape(edu.id)}"]`);
      if (!card) continue;
      for (const field of ["institution", "degree", "period", "location"]) {
        const target = card.querySelector(`[data-edu-field="${field}"]`);
        if (target && edu[field] && typeof edu[field][lang] === "string") {
          setBidiTextContent(target, edu[field][lang]);
        }
      }
      for (const listField of ["completedCoursework", "currentCoursework"]) {
        const listEl = card.querySelector(`ul[data-edu-field="${listField}"]`);
        const items = edu[listField]?.[lang];
        if (listEl && Array.isArray(items)) {
          listEl.replaceChildren(...items.map(createTextListItem));
        }
      }
    }
  }

  // Honors
  if (Array.isArray(profile.honors)) {
    for (const honor of profile.honors) {
      const itemEl = document.querySelector(`li[data-honor-id="${CSS.escape(honor.id)}"]`);
      if (!itemEl) continue;
      const badgeEl = itemEl.querySelector('[data-honor-field="badge"]');
      const titleEl = itemEl.querySelector('[data-honor-field="title"]');
      if (badgeEl && honor.badge?.[lang]) {
        setBidiTextContent(badgeEl, honor.badge[lang], {
          wrapMixedInSpan: badgeEl.classList.contains("badge"),
        });
      }
      if (titleEl && honor.title?.[lang]) {
        setBidiTextContent(titleEl, honor.title[lang]);
      }
    }
  }

  // Technical skills matrix (supports both string and { en, fa } items)
  if (Array.isArray(profile.skills)) {
    for (const group of profile.skills) {
      const groupEl = document.querySelector(`article[data-skill-group="${CSS.escape(group.id)}"]`);
      if (!groupEl) continue;
      const labelEl = groupEl.querySelector("[data-skill-label]");
      if (labelEl && group.label?.[lang]) {
        setBidiTextContent(labelEl, group.label[lang]);
      }
      const listEl = groupEl.querySelector("ul[data-skill-items]");
      if (listEl && Array.isArray(group.items)) {
        const nodes = group.items
          .map((item) => {
            const text = typeof item === "string" ? item : item?.[lang];
            if (typeof text !== "string" || !text.trim()) return null;
            const li = document.createElement("li");
            li.className = "tag";
            setBidiTextContent(li, text, { wrapMixedInSpan: true });
            return li;
          })
          .filter(Boolean);
        listEl.replaceChildren(...nodes);
      }
    }
  }

  // Spoken languages
  if (Array.isArray(profile.spokenLanguages)) {
    for (const spoken of profile.spokenLanguages) {
      const row = document.querySelector(`div[data-spoken-id="${CSS.escape(spoken.id)}"]`);
      if (!row) continue;
      const nameEl = row.querySelector('[data-spoken-field="name"]');
      const levelEl = row.querySelector('[data-spoken-field="level"]');
      if (nameEl && spoken.name?.[lang]) {
        setBidiTextContent(nameEl, spoken.name[lang]);
      }
      if (levelEl && spoken.level?.[lang]) {
        setBidiTextContent(levelEl, spoken.level[lang]);
      }
    }
  }
}

export function applyTranslations({ lang, i18n, profile }) {
  const dict = i18n?.[lang];
  if (!dict) return;

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";

  for (const el of document.querySelectorAll("[data-i18n]")) {
    const val = getByPath(dict, el.dataset.i18n);
    if (typeof val === "string") {
      if (el.id === "lang-toggle") {
        el.textContent = val;
      } else if (lang === "fa" || PERSIAN_RE.test(val)) {
        setBidiTextContent(el, val, { wrapMixedInSpan: el.classList.contains("btn") });
      } else {
        el.removeAttribute("dir");
        el.removeAttribute("lang");
        el.textContent = val;
      }
    }
  }

  for (const el of document.querySelectorAll("[data-i18n-aria-label]")) {
    const val = getByPath(dict, el.dataset.i18nAriaLabel);
    if (typeof val === "string") {
      el.setAttribute("aria-label", val);
    }
  }

  for (const el of document.querySelectorAll("[data-i18n-alt]")) {
    const val = getByPath(dict, el.dataset.i18nAlt);
    if (typeof val === "string") {
      el.setAttribute("alt", val);
    }
  }

  updateProfileSection(profile, lang);

  // Title & meta description
  const isNotFound = Boolean(document.getElementById("not-found-heading"));
  if (isNotFound) {
    if (typeof dict.notFound?.pageTitle === "string") {
      document.title = dict.notFound.pageTitle;
    }
  } else {
    const customTitle = dict.meta?.title;
    if (typeof customTitle === "string" && customTitle.trim()) {
      document.title = customTitle;
    } else if (profile?.identity?.name?.[lang] && dict.hero?.eyebrow) {
      document.title = `${profile.identity.name[lang]} — ${dict.hero.eyebrow}`;
    }

    const metaDesc = document.querySelector('meta[name="description"]');
    const descText = dict.meta?.description ?? profile?.identity?.summary?.[lang];
    if (metaDesc && typeof descText === "string" && descText.trim()) {
      metaDesc.setAttribute("content", descText);
    }
  }

  const langToggle = document.getElementById("lang-toggle");
  if (langToggle) {
    langToggle.setAttribute("lang", lang === "en" ? "fa" : "en");
    langToggle.setAttribute("dir", lang === "en" ? "rtl" : "ltr");
    langToggle.setAttribute("aria-pressed", String(lang === "fa"));
  }
}

export function initI18n({ i18n, profile, initialLang, onLangChange }) {
  let currentLang = VALID_LANGS.has(initialLang) ? initialLang : resolveInitialLang();

  const applyAndNotify = (nextLang, { syncUrl = false } = {}) => {
    currentLang = VALID_LANGS.has(nextLang) ? nextLang : "en";
    applyTranslations({ lang: currentLang, i18n, profile });
    if (syncUrl) {
      syncUrlLang(currentLang);
    }
    onLangChange?.(currentLang);
  };

  let hasQueryParam = false;
  try {
    hasQueryParam = new URLSearchParams(window.location.search).has("lang");
  } catch {
    hasQueryParam = false;
  }

  applyAndNotify(currentLang, { syncUrl: hasQueryParam || currentLang === "fa" });

  const langToggle = document.getElementById("lang-toggle");
  if (langToggle) {
    langToggle.addEventListener("click", () => {
      const nextLang = currentLang === "en" ? "fa" : "en";
      writeStorage(STORAGE_KEY, nextLang);
      applyAndNotify(nextLang, { syncUrl: true });
    });
  }

  return {
    getLang: () => currentLang,
    setLang: (nextLang) => {
      writeStorage(STORAGE_KEY, nextLang);
      applyAndNotify(nextLang, { syncUrl: true });
    },
  };
}
