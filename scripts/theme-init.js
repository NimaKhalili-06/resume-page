(() => {
  const STORAGE_KEY = "nk-theme";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) {
        meta.setAttribute("content", stored);
      }
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
})();
