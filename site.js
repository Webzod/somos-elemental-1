const VENEZUELA_TIME_ZONE = "America/Caracas";
const EXCHANGE_RATE_URL = "https://ve.dolarapi.com/v1/dolares/oficial";
const THEME_STORAGE_KEY = "axs-time-theme";

window.AXS_EXCHANGE_RATE = { rate: null, updatedAt: null, error: null };

function applyTheme(theme, persist = false) {
  const isLight = theme === "light";
  if (isLight) {
    document.documentElement.dataset.theme = "light";
  } else {
    delete document.documentElement.dataset.theme;
  }

  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isLight ? "#ffffff" : "#09090a");

  const toggle = document.querySelector("[data-theme-toggle]");
  const label = document.querySelector("[data-theme-label]");
  if (toggle) {
    const nextAction = isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro";
    toggle.setAttribute("aria-pressed", String(isLight));
    toggle.setAttribute("aria-label", nextAction);
    toggle.title = nextAction;
  }
  if (label) {
    label.textContent = isLight ? "Oscuro" : "Claro";
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isLight ? "light" : "dark");
    } catch (error) {
      console.error("No se pudo guardar la preferencia de tema.", error);
    }
  }
}

function initThemeToggle() {
  let savedTheme = "dark";
  try {
    if (localStorage.getItem(THEME_STORAGE_KEY) === "light") savedTheme = "light";
  } catch {}
  if (document.documentElement.dataset.theme === "light") savedTheme = "light";

  applyTheme(savedTheme, false);

  const toggle = document.querySelector("[data-theme-toggle]");
  if (!toggle) return;
  toggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    applyTheme(nextTheme, true);
  });
}

function renderRateStatus(rateInfo) {
  const status = document.querySelector("[data-rate-status]");
  if (!status) return;

  if (rateInfo.error) {
    status.textContent = "no disponible; verifica la tasa antes de comprar";
    return;
  }

  if (!Number.isFinite(rateInfo.rate)) {
    status.textContent = "consultando tasa oficial…";
    return;
  }

  const updatedAt = new Intl.DateTimeFormat("es-VE", {
    timeZone: VENEZUELA_TIME_ZONE,
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(rateInfo.updatedAt));
  status.textContent = `1 USD = Bs ${new Intl.NumberFormat("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rateInfo.rate)} · actualizada ${updatedAt} (Venezuela)`;
}

async function updateExchangeRate() {
  try {
    const response = await fetch(EXCHANGE_RATE_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`La fuente de tasa respondió con HTTP ${response.status}.`);

    const data = await response.json();
    const rate = Number(data.promedio);
    const updatedAt = new Date(data.fechaActualizacion);
    if (!Number.isFinite(rate) || rate <= 0 || Number.isNaN(updatedAt.getTime())) {
      throw new Error("La fuente de tasa devolvió datos incompletos o inválidos.");
    }

    window.AXS_EXCHANGE_RATE = { rate, updatedAt: updatedAt.toISOString(), error: null };
  } catch (error) {
    console.error("No se pudo actualizar la tasa oficial del dólar.", error);
    window.AXS_EXCHANGE_RATE = { rate: null, updatedAt: null, error: error.message };
  }

  renderRateStatus(window.AXS_EXCHANGE_RATE);
  window.dispatchEvent(new CustomEvent("axs-rate-updated", { detail: window.AXS_EXCHANGE_RATE }));
}

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

function observeReveals(root = document) {
  root.querySelectorAll(".reveal:not(.is-visible)").forEach((element) => revealObserver.observe(element));
}

window.AXS_OBSERVE_REVEALS = observeReveals;
observeReveals();

initThemeToggle();
renderRateStatus(window.AXS_EXCHANGE_RATE);
updateExchangeRate();
window.setInterval(updateExchangeRate, 30 * 60_000);