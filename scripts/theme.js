const STORAGE_KEY = "nk-theme";
const VALID_THEMES = new Set(["light", "dark"]);

let memoryOverride = null;
let storageWriteFailed = false;
let lastKnownLang = "en";
let i18nGetter = () => null;

function readStoredTheme() {
  if (storageWriteFailed) {
    return memoryOverride;
  }
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return VALID_THEMES.has(val) ? val : null;
  } catch {
    return memoryOverride;
  }
}

function writeStoredTheme(theme) {
  memoryOverride = theme;
  try {
    if (theme === null) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, theme);
    }
    storageWriteFailed = false;
  } catch {
    storageWriteFailed = true;
    // Keep memoryOverride when storage is unavailable.
  }
}

function getSystemTheme(mql) {
  return mql.matches ? "dark" : "light";
}

function getEffectiveTheme(mql) {
  return readStoredTheme() ?? getSystemTheme(mql);
}

function resolveAriaLabel(key, lang, i18nData) {
  const dict = i18nData ?? i18nGetter();
  const label = dict?.[lang]?.actions?.[key];
  if (typeof label === "string" && label.trim()) {
    return label;
  }
  if (lang === "fa") {
    return key === "themeToLight"
      ? "تغییر به حالت روشن"
      : "تغییر به حالت تیره";
  }
  return key === "themeToLight"
    ? "Switch to light theme"
    : "Switch to dark theme";
}

export function syncThemeAria(lang = lastKnownLang, i18nData = null) {
  lastKnownLang = lang;
  const toggleBtn = document.getElementById("theme-toggle");
  if (!toggleBtn) return;

  const mql = window.matchMedia("(prefers-color-scheme: dark)");
  const effective = getEffectiveTheme(mql);
  const isDark = effective === "dark";
  const key = isDark ? "themeToLight" : "themeToDark";

  toggleBtn.setAttribute("aria-pressed", String(isDark));
  toggleBtn.dataset.i18nAriaLabel = `actions.${key}`;
  toggleBtn.setAttribute("aria-label", resolveAriaLabel(key, lang, i18nData));
}

function applyTheme(override, mql) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute("content", override ?? "light dark");
  }
  syncThemeAria(lastKnownLang);
}

export function initTheme(getI18n = () => null) {
  i18nGetter = getI18n;
  const mql = window.matchMedia("(prefers-color-scheme: dark)");
  const toggleBtn = document.getElementById("theme-toggle");

  // Sync initial DOM state from storage (without deleting any stored override).
  applyTheme(readStoredTheme(), mql);

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const current = getEffectiveTheme(mql);
      const target = current === "dark" ? "light" : "dark";
      if (target === getSystemTheme(mql)) {
        writeStoredTheme(null);
        applyTheme(null, mql);
      } else {
        writeStoredTheme(target);
        applyTheme(target, mql);
      }
    });
  }

  // Never erase an explicit stored override on OS scheme change.
  mql.addEventListener("change", () => {
    applyTheme(readStoredTheme(), mql);
  });

  // Cross-tab synchronization.
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      memoryOverride = VALID_THEMES.has(event.newValue) ? event.newValue : null;
      storageWriteFailed = false;
      applyTheme(readStoredTheme(), mql);
    }
  });
}
