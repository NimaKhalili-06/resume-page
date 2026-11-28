let statusTimer = null;
let statusFrame = null;
let lastMessage = "";

function legacyCopy(text) {
  const previousFocus = document.activeElement;
  const field = document.createElement("textarea");
  field.value = text;
  field.setAttribute("readonly", "");
  field.className = "visually-hidden";
  document.body.append(field);
  field.select();
  field.setSelectionRange(0, text.length);
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus?.({ preventScroll: true });
  }
}

async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return legacyCopy(text);
    }
  }
  return legacyCopy(text);
}

function getFeedbackMessage(ok, kind, lang, i18nData) {
  const statusDict = i18nData?.[lang]?.status;
  if (!ok) {
    return statusDict?.copyFailed ?? "Copy failed. Please select and copy manually.";
  }
  if (kind === "email") {
    return statusDict?.copiedEmail ?? "Email address copied to clipboard.";
  }
  if (kind === "phone") {
    return statusDict?.copiedPhone ?? "Phone number copied to clipboard.";
  }
  return statusDict?.copied ?? "Copied to clipboard.";
}

function announceStatus(message) {
  const statusEl = document.getElementById("copy-status");
  if (!statusEl) return;

  if (statusTimer !== null) {
    window.clearTimeout(statusTimer);
    statusTimer = null;
  }
  if (statusFrame !== null) {
    window.cancelAnimationFrame(statusFrame);
    statusFrame = null;
  }

  // VoiceOver skips identical consecutive live-region announcements.
  let nextMessage = message;
  if (nextMessage === lastMessage) {
    nextMessage += "\u00A0";
  }
  lastMessage = nextMessage;

  statusEl.textContent = "";
  statusFrame = window.requestAnimationFrame(() => {
    statusFrame = null;
    statusEl.textContent = nextMessage;
  });

  statusTimer = window.setTimeout(() => {
    statusEl.textContent = "";
    statusTimer = null;
  }, 5000);
}

export function clearCopyStatus() {
  if (statusTimer !== null) {
    window.clearTimeout(statusTimer);
    statusTimer = null;
  }
  if (statusFrame !== null) {
    window.cancelAnimationFrame(statusFrame);
    statusFrame = null;
  }
  lastMessage = "";
  const statusEl = document.getElementById("copy-status");
  if (statusEl) {
    statusEl.textContent = "";
  }
}

export function initContact(getLang = () => "en", getI18n = () => null) {
  document.addEventListener("click", async (event) => {
    const btn = event.target.closest("button[data-copy-value]");
    if (!btn) return;

    const value = btn.dataset.copyValue;
    if (!value) return;

    const kind = btn.dataset.copyKind ?? "";
    const ok = await copyToClipboard(value);
    const message = getFeedbackMessage(ok, kind, getLang(), getI18n());
    announceStatus(message);
  });
}
