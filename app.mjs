import { catalogStorageKey, loadCatalog, saveCatalog, vendorOffers } from "./catalog.mjs";
import { initCatalogEditor } from "./catalog-editor.mjs";
import { optimize, parsePoints } from "./optimizer.mjs";

const integer = new Intl.NumberFormat("en-IE");
const euros = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});
const euroRate = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

const form = document.querySelector("#balance-form");
const input = document.querySelector("#points");
const error = document.querySelector("#points-error");
const overallResult = document.querySelector("#overall-result");
const results = document.querySelector("#results");
const context = document.querySelector("#results-context");
const status = document.querySelector("#results-status");
const catalogRates = document.querySelector("#catalog-rates");
const addVendor = document.querySelector("#add-vendor");
const catalogStatus = document.querySelector("#catalog-status");
let vendors = loadCatalog();
let balance = parsePoints(input.value) ?? 500n;

function escapeHtml(text) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return text.replace(/[&<>"']/g, (character) => entities[character]);
}

function formatEuros(cents) {
  const amount = BigInt(cents);
  const fraction = amount % 100n;
  const whole = euros.format(amount / 100n);
  return fraction === 0n ? whole : `${whole}.${String(fraction).padStart(2, "0")}`;
}

function vendorTitle(vendor, headingLevel) {
  const name = escapeHtml(vendor.name);
  const type = vendor.type ? `<p>${escapeHtml(vendor.type)}</p>` : "";
  const brand = vendor.name.trim().toLowerCase();
  const iconClass = brand === "amazon" || brand === "mastercard" ? brand : "";
  const mark = brand === "mastercard" ? "" : escapeHtml([...vendor.name][0]);
  return `
    <div class="vendor-heading">
      <span class="vendor-icon ${iconClass}" aria-hidden="true">${mark}</span>
      <div>
        <h${headingLevel}>${name}</h${headingLevel}>
        ${type}
      </div>
    </div>`;
}

function redemptionStats({ value, spent, left }) {
  return `
    <dl class="redemption-stats">
      <div class="primary-stat"><dt>Total value</dt><dd>${formatEuros(value)}</dd></div>
      <div><dt>Points used</dt><dd>${integer.format(spent)}</dd></div>
      <div><dt>Points left</dt><dd>${integer.format(left)}</dd></div>
    </dl>`;
}

function voucherList(vouchers) {
  return `
    <ul class="voucher-list">
      ${vouchers.map(({ value, cost, quantity }) => {
        const subtotal = quantity * BigInt(cost);
        const each = quantity > 1n ? ` · ${integer.format(cost)} each` : "";
        return `
          <li>
            <span class="voucher-quantity">${integer.format(quantity)} ×</span> ${formatEuros(value)}
            <span class="voucher-cost">${integer.format(subtotal)} ${subtotal === 1n ? "pt" : "pts"}${each}</span>
          </li>`;
      }).join("")}
    </ul>`;
}

function renderResults(points) {
  const offers = vendors.map(vendorOffers);
  const entries = vendors.map((vendor, index) => ({ vendor, ...optimize(points, offers[index]) }));
  entries.sort((first, second) => {
    if (first.value === second.value) return 0;
    return first.value > second.value ? -1 : 1;
  });

  const overall = optimize(points, offers.flat());
  const groups = entries.map(({ vendor }) => ({
    vendor,
    vouchers: overall.vouchers.filter(({ vendorId }) => vendorId === vendor.id),
  })).filter(({ vouchers }) => vouchers.length);

  let combination = '<p class="empty-combination">No vouchers fit this balance.</p>';
  if (!vendors.length) {
    combination = '<p class="empty-combination">Add a vendor in the <a href="#catalog">reward catalog</a> to calculate a redemption.</p>';
  } else if (groups.length) {
    combination = `<div class="vendor-combinations">
      ${groups.map(({ vendor, vouchers }) => `
        <div class="vendor-combination"><strong>${escapeHtml(vendor.name)}</strong>${voucherList(vouchers)}</div>`).join("")}
    </div>`;
  }

  overallResult.innerHTML = `
    <article class="vendor-card overall-card" aria-labelledby="overall-title">
      <div class="overall-summary">
        <h3 id="overall-title"><span class="sparkle" aria-hidden="true"></span> Best overall</h3>
        ${redemptionStats(overall)}
      </div>
      <div class="overall-combination">
        <h4>Voucher combination</h4>
        ${combination}
      </div>
    </article>`;

  results.innerHTML = entries.map((entry) => {
    const { vendor, vouchers } = entry;
    const emptyMessage = vendor.rates.length
      ? `You need at least ${Math.min(...vendor.rates.map(([, cost]) => cost))} points.`
      : "This vendor has no voucher rates.";
    return `
      <article class="vendor-card">
        <header class="vendor-card-heading">${vendorTitle(vendor, 4)}</header>
        ${redemptionStats(entry)}
        <div class="combination">
          <p>Voucher combination</p>
          ${vouchers.length ? voucherList(vouchers) : `<p class="empty-combination">${emptyMessage}</p>`}
        </div>
      </article>`;
  }).join("");

  document.querySelector("#vendor-results").hidden = !entries.length;
  const formattedPoints = `${integer.format(points)} ${points === 1n ? "point" : "points"}`;
  context.textContent = `Best combinations with ${formattedPoints}.`;
  if (!entries.length) return "No vendors in the reward catalog.";
  const summary = entries.map(({ vendor, value }) => `${vendor.name} ${formatEuros(value)}`).join(", ");
  return `${formattedPoints}. Best overall ${formatEuros(overall.value)}. Single-vendor options: ${summary}.`;
}

function renderCatalog() {
  catalogRates.innerHTML = vendors.map((vendor) => `
    <article class="vendor-card catalog-card">
      <header class="vendor-card-heading">
        ${vendorTitle(vendor, 2)}
        <button class="button-secondary" type="button" data-edit-vendor="${escapeHtml(vendor.id)}" aria-label="Edit ${escapeHtml(vendor.name)}">Edit</button>
      </header>
      ${vendor.rates.length ? `<table aria-label="${escapeHtml(vendor.name)} redemption rates">
        <thead><tr><th scope="col">Voucher value</th><th scope="col">Point cost</th><th scope="col">€ per 100 pts</th></tr></thead>
        <tbody>
          ${vendor.rates.map(([value, cost]) => `
            <tr><th scope="row">${formatEuros(value)}</th><td>${integer.format(cost)}</td><td>${euroRate.format(value / cost)}</td></tr>`).join("")}
        </tbody>
      </table>` : '<p class="empty-combination">No voucher rates.</p>'}
    </article>`).join("") || '<p class="vendor-card empty-catalog">No vendors in the catalog. Add a vendor and its voucher rates to get started.</p>';
}

const openEditor = initCatalogEditor({
  getVendors: () => vendors,
  onSave(updated, message, focusId) {
    vendors = updated;
    const saved = saveCatalog(vendors);
    renderCatalog();
    renderResults(balance);
    catalogStatus.textContent = saved ? message : `${message} Browser storage is unavailable. Changes apply until you leave or reload the page.`;
    const editButton = [...catalogRates.querySelectorAll("[data-edit-vendor]")].find((button) => button.dataset.editVendor === focusId);
    (editButton ?? addVendor).focus();
  },
});

addVendor.addEventListener("click", () => openEditor());
catalogRates.addEventListener("click", (event) => {
  const button = event.target.closest("[data-edit-vendor]");
  if (button) openEditor(vendors.find(({ id }) => id === button.dataset.editVendor));
});

window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== catalogStorageKey) return;
  vendors = loadCatalog();
  renderCatalog();
  renderResults(balance);
  catalogStatus.textContent = "Catalog updated from another tab.";
});

function clearError() {
  error.hidden = true;
  error.textContent = "";
  input.removeAttribute("aria-invalid");
  input.setAttribute("aria-describedby", "points-hint");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const points = parsePoints(input.value);
  if (points === null) {
    error.textContent = "Enter a whole number of points, 0 or more.";
    error.hidden = false;
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", "points-hint points-error");
    input.focus();
    return;
  }

  clearError();
  input.value = integer.format(points);
  balance = points;
  status.textContent = renderResults(balance);
});

input.addEventListener("input", clearError);

function showView(focusHeading = false) {
  const catalog = location.hash === "#catalog";
  const calculatorView = document.querySelector("#calculator-view");
  const catalogView = document.querySelector("#catalog-view");
  const changed = catalog !== calculatorView.hidden;

  calculatorView.hidden = catalog;
  catalogView.hidden = !catalog;
  for (const link of document.querySelectorAll(".navigation a")) {
    if (link.hash === (catalog ? "#catalog" : "#calculator")) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  document.title = catalog ? "Reward catalog | Reward Zone Calculator" : "Reward Zone Calculator";

  if (changed && focusHeading) {
    document.querySelector(catalog ? "#catalog-title" : "#calculator-title").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

window.addEventListener("hashchange", () => showView(true));
renderCatalog();
renderResults(balance);
showView();
