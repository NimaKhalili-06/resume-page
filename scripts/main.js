import { initTheme, syncThemeAria } from "./theme.js";
import { initI18n, resolveInitialLang } from "./i18n.js";
import { initProjects, setProjectsLanguage } from "./projects.js";
import { clearCopyStatus, initContact } from "./contact.js";

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  return response.json();
}

function bootstrap() {
  const state = {
    lang: resolveInitialLang(),
    i18n: null,
  };

  initTheme(() => state.i18n);
  initContact(
    () => state.lang,
    () => state.i18n,
  );

  const printBtn = document.getElementById("print-resume-btn");
  if (printBtn) {
    printBtn.addEventListener("click", () => {
      window.print();
    });
  }

  Promise.all([
    fetchJson("./data/profile.json"),
    fetchJson("./data/projects.json"),
    fetchJson("./data/i18n.json"),
  ])
    .then(([profile, projects, i18n]) => {
      state.i18n = i18n;
      const i18nController = initI18n({
        i18n,
        profile,
        initialLang: state.lang,
        onLangChange: (nextLang) => {
          state.lang = nextLang;
          setProjectsLanguage(nextLang);
          clearCopyStatus();
          syncThemeAria(nextLang, i18n);
        },
      });
      state.lang = i18nController.getLang();
      initProjects({ projects, i18n, lang: state.lang });
      syncThemeAria(state.lang, i18n);
    })
    .catch((err) => {
      // Preserve SSR HTML intact when static JSON assets are unavailable.
      console.warn("Failed to hydrate portfolio data:", err);
    });
}

bootstrap();
