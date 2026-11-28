import { setBidiTextContent } from "./i18n.js";

let state = {
  initialized: false,
  projects: [],
  i18n: null,
  lang: "en",
  activeFilter: "all",
  openProjectId: null,
  lastInvoker: null,
};

function sanitizeExternalUrl(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function buildMetricsNodes(metrics, lang) {
  if (!Array.isArray(metrics)) return [];
  return metrics.map((metric) => {
    const wrapper = document.createElement("div");
    wrapper.className = "project-metric";

    const dt = document.createElement("dt");
    setBidiTextContent(dt, metric?.label?.[lang] ?? "");

    const dd = document.createElement("dd");
    const val = typeof metric?.value === "string" ? metric.value : "";
    setBidiTextContent(dd, val);

    wrapper.append(dt, dd);
    return wrapper;
  });
}

function buildHighlightNodes(highlights, lang) {
  const list = highlights?.[lang];
  if (!Array.isArray(list)) return [];
  return list.map((item) => {
    const li = document.createElement("li");
    setBidiTextContent(li, typeof item === "string" ? item : "");
    return li;
  });
}

function buildStackNodes(stack) {
  if (!Array.isArray(stack)) return [];
  return stack
    .filter((tech) => typeof tech === "string" && tech.trim())
    .map((tech) => {
      const li = document.createElement("li");
      li.className = "tag";
      setBidiTextContent(li, tech, { wrapMixedInSpan: true });
      return li;
    });
}

function buildExternalLinkNodes(links, lang) {
  if (!Array.isArray(links)) return [];
  const nodes = [];
  for (const link of links) {
    const safeUrl = sanitizeExternalUrl(link?.url);
    if (!safeUrl) continue;
    const anchor = document.createElement("a");
    anchor.className = "btn btn-secondary";
    anchor.setAttribute("href", safeUrl);
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noopener noreferrer");
    const rawLabel = link?.label?.[lang];
    const labelText = typeof rawLabel === "string" && rawLabel.trim() ? rawLabel : safeUrl;
    setBidiTextContent(anchor, labelText, { wrapMixedInSpan: true });
    nodes.push(anchor);
  }
  return nodes;
}

function renderProjectCards() {
  const grid = document.getElementById("projects-grid");
  const tpl = document.getElementById("project-card-tpl");
  if (!grid || !tpl) return;

  const viewArchText = state.i18n?.[state.lang]?.actions?.viewArch ?? "Architecture & Details";
  const fragment = document.createDocumentFragment();

  for (const proj of state.projects) {
    const clone = tpl.content.cloneNode(true);
    const article = clone.querySelector(".project-card");
    if (!article) continue;

    article.dataset.projectId = proj.id ?? "";
    article.dataset.category = proj.category ?? "";

    const setText = (selector, text) => {
      const el = clone.querySelector(selector);
      if (el) {
        setBidiTextContent(el, text ?? "", {
          wrapMixedInSpan: el.classList.contains("badge"),
        });
      }
    };

    setText('[data-tpl="categoryLabel"]', proj.categoryLabel?.[state.lang] ?? proj.category ?? "");
    setText('[data-tpl="status"]', proj.status?.[state.lang] ?? "");
    setText('[data-tpl="year"]', proj.year?.[state.lang] ?? "");
    setText('[data-tpl="title"]', proj.title?.[state.lang] ?? "");
    setText('[data-tpl="subtitle"]', proj.subtitle?.[state.lang] ?? "");
    setText('[data-tpl="summary"]', proj.summary?.[state.lang] ?? "");

    const metricsEl = clone.querySelector('[data-tpl="metrics"]');
    if (metricsEl) {
      metricsEl.replaceChildren(...buildMetricsNodes(proj.metrics, state.lang));
    }

    const highlightsEl = clone.querySelector('[data-tpl="highlights"]');
    if (highlightsEl) {
      highlightsEl.replaceChildren(...buildHighlightNodes(proj.highlights, state.lang));
    }

    const stackEl = clone.querySelector('[data-tpl="stack"]');
    if (stackEl) {
      stackEl.replaceChildren(...buildStackNodes(proj.stack));
    }

    const actionsEl = clone.querySelector(".project-card__actions");
    const openBtn = clone.querySelector("[data-open-arch]");
    if (openBtn) {
      openBtn.dataset.openArch = proj.id ?? "";
      openBtn.dataset.i18n = "actions.viewArch";
      setBidiTextContent(openBtn, viewArchText, {
        wrapMixedInSpan: openBtn.classList.contains("btn"),
      });
    }
    if (actionsEl) {
      for (const linkNode of buildExternalLinkNodes(proj.links, state.lang)) {
        actionsEl.append(linkNode);
      }
    }

    fragment.append(clone);
  }

  grid.replaceChildren(fragment);
}

function applyFilter(filterValue, { announce = false } = {}) {
  state.activeFilter = filterValue;
  const grid = document.getElementById("projects-grid");
  const emptyEl = document.getElementById("projects-empty");
  const statusEl = document.getElementById("projects-status");

  for (const btn of document.querySelectorAll(".filter-bar [data-project-filter]")) {
    const isSelected = btn.dataset.projectFilter === state.activeFilter;
    btn.setAttribute("aria-pressed", String(isSelected));
  }

  let visibleCount = 0;
  if (grid) {
    for (const card of grid.querySelectorAll(".project-card")) {
      const matches = state.activeFilter === "all" || card.dataset.category === state.activeFilter;
      card.hidden = !matches;
      if (matches) visibleCount += 1;
    }
    grid.hidden = visibleCount === 0;
  }

  if (emptyEl) {
    emptyEl.hidden = visibleCount > 0;
  }

  if (announce && statusEl) {
    const template = state.i18n?.[state.lang]?.status?.filterCount ?? "Showing {count} project(s).";
    statusEl.textContent = template.replace("{count}", String(visibleCount));
  }
}

function populateDialog(proj) {
  const lang = state.lang;
  const setById = (id, text) => {
    const el = document.getElementById(id);
    if (el) {
      setBidiTextContent(el, text ?? "", {
        wrapMixedInSpan: el.classList.contains("badge"),
      });
    }
  };

  setById("project-dialog-category", proj.categoryLabel?.[lang] ?? proj.category ?? "");
  setById("project-dialog-status", proj.status?.[lang] ?? "");
  setById("project-dialog-year", proj.year?.[lang] ?? "");
  setById("project-dialog-title", proj.title?.[lang] ?? "");
  setById("project-dialog-subtitle", proj.subtitle?.[lang] ?? "");
  setById("project-dialog-summary", proj.summary?.[lang] ?? "");

  const metricsEl = document.getElementById("project-dialog-metrics");
  if (metricsEl) {
    metricsEl.replaceChildren(...buildMetricsNodes(proj.metrics, lang));
  }

  const archEl = document.getElementById("project-dialog-arch");
  if (archEl) {
    const sections = (proj.architectureSections ?? []).map((sec) => {
      const sectionEl = document.createElement("section");
      sectionEl.className = "arch-section";

      const heading = document.createElement("h4");
      setBidiTextContent(heading, sec?.title?.[lang] ?? "");

      const ul = document.createElement("ul");
      const points = sec?.points?.[lang];
      if (Array.isArray(points)) {
        ul.replaceChildren(
          ...points.map((pt) => {
            const li = document.createElement("li");
            setBidiTextContent(li, typeof pt === "string" ? pt : "");
            return li;
          }),
        );
      }

      sectionEl.append(heading, ul);
      return sectionEl;
    });
    archEl.replaceChildren(...sections);
  }

  const highlightsEl = document.getElementById("project-dialog-highlights");
  if (highlightsEl) {
    highlightsEl.replaceChildren(...buildHighlightNodes(proj.highlights, lang));
  }

  const stackEl = document.getElementById("project-dialog-stack");
  if (stackEl) {
    stackEl.replaceChildren(...buildStackNodes(proj.stack));
  }

  const linksEl = document.getElementById("project-dialog-links");
  if (linksEl) {
    linksEl.replaceChildren(...buildExternalLinkNodes(proj.links, lang));
  }
}

function setupDialogHandlers() {
  const dialog = document.getElementById("project-dialog");
  const closeBtn = document.getElementById("project-dialog-close");
  const grid = document.getElementById("projects-grid");
  if (!dialog) return;

  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      dialog.close();
    });
  }

  // Fallback light-dismiss for browsers without native <dialog closedby="any"> (e.g. Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (event) => {
      pressedOutside = isOutside(event);
    });
    dialog.addEventListener("pointerup", (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    });
  }

  dialog.addEventListener("close", () => {
    dialog.returnValue = "";
    const closedPid = state.openProjectId;
    const invoker = state.lastInvoker;
    state.openProjectId = null;
    state.lastInvoker = null;

    if (invoker?.isConnected) {
      invoker.focus({ preventScroll: true });
    } else if (closedPid && grid) {
      const fallbackBtn = grid.querySelector(`[data-open-arch="${CSS.escape(closedPid)}"]`);
      fallbackBtn?.focus({ preventScroll: true });
    }
  });
}

function openProjectDialog(projectId, invoker) {
  const dialog = document.getElementById("project-dialog");
  if (!dialog) return;
  const proj = state.projects.find((p) => p.id === projectId);
  if (!proj) return;

  state.openProjectId = proj.id;
  state.lastInvoker = invoker ?? document.activeElement;
  populateDialog(proj);

  if (!dialog.open) {
    dialog.showModal();
  }

  const bodyEl = dialog.querySelector(".project-dialog__body");
  if (bodyEl) {
    bodyEl.scrollTop = 0;
  }
}

export function setProjectsLanguage(nextLang) {
  state.lang = nextLang;
  if (!state.initialized) return;
  renderProjectCards();
  applyFilter(state.activeFilter, { announce: false });

  const statusEl = document.getElementById("projects-status");
  if (statusEl) {
    statusEl.textContent = "";
  }

  const dialog = document.getElementById("project-dialog");
  if (dialog?.open && state.openProjectId) {
    const proj = state.projects.find((p) => p.id === state.openProjectId);
    if (proj) {
      populateDialog(proj);
    }
  }
}

export function initProjects({ projects, i18n, lang }) {
  state.initialized = true;
  state.projects = Array.isArray(projects) ? projects : [];
  state.i18n = i18n;
  state.lang = lang ?? "en";

  renderProjectCards();
  applyFilter("all", { announce: false });
  setupDialogHandlers();

  const filterBar = document.querySelector(".filter-bar");
  if (filterBar) {
    filterBar.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-project-filter]");
      if (!btn) return;
      applyFilter(btn.dataset.projectFilter || "all", { announce: true });
    });
  }

  const grid = document.getElementById("projects-grid");
  if (grid) {
    grid.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-open-arch]");
      if (!btn) return;
      openProjectDialog(btn.dataset.openArch, btn);
    });
  }
}
