import { isPositiveInteger } from "./catalog.mjs";

export function initCatalogEditor({ getVendors, onSave }) {
  const dialog = document.querySelector("#vendor-dialog");
  const form = dialog.querySelector("form");
  const title = dialog.querySelector("#vendor-dialog-title");
  const nameField = form.elements.namedItem("name");
  const typeField = form.elements.namedItem("type");
  const editorError = dialog.querySelector("#editor-error");
  const addRate = dialog.querySelector("#add-rate");
  const rows = dialog.querySelector("#rate-rows");
  const template = document.querySelector("#rate-row-template");
  const footer = dialog.querySelector(".editor-footer");
  const askRemove = dialog.querySelector("#ask-remove-vendor");
  const confirmation = dialog.querySelector("#remove-confirmation");
  const keepVendor = dialog.querySelector("#keep-vendor");
  let editing;

  function labelRates() {
    [...rows.children].forEach((row, index) => {
      const number = index + 1;
      row.querySelector("[data-rate-value]").setAttribute("aria-label", `Voucher value in euros, rate ${number}`);
      row.querySelector("[data-rate-cost]").setAttribute("aria-label", `Point cost, rate ${number}`);
      row.querySelector("[data-remove-rate]").setAttribute("aria-label", `Remove rate ${number}`);
    });
  }

  function addRow([cents, cost] = []) {
    const row = template.content.firstElementChild.cloneNode(true);
    if (cents !== undefined) row.querySelector("[data-rate-value]").value = cents / 100;
    if (cost !== undefined) row.querySelector("[data-rate-cost]").value = cost;
    rows.append(row);
    return row;
  }

  function changeConfirmation(show) {
    confirmation.hidden = !show;
    footer.hidden = show;
  }

  function currentCatalog() {
    const vendors = getVendors();
    if (!editing) return vendors;
    const current = vendors.find(({ id }) => id === editing.id);
    if (JSON.stringify(current) === JSON.stringify(editing)) return vendors;

    changeConfirmation(false);
    editorError.textContent = "This vendor changed in another tab. Close the editor and reopen it to see the latest rates.";
    return null;
  }

  addRate.addEventListener("click", () => {
    const row = addRow();
    labelRates();
    editorError.textContent = "";
    row.querySelector("input").focus();
  });

  rows.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-rate]");
    if (!button) return;
    const row = button.closest(".rate-row");
    const next = row.nextElementSibling ?? row.previousElementSibling;
    row.remove();
    labelRates();
    (next?.querySelector("[data-remove-rate]") ?? addRate).focus();
  });

  form.addEventListener("input", () => { editorError.textContent = ""; });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!confirmation.hidden) return;
    const vendors = currentCatalog();
    if (!vendors) return;

    const name = nameField.value.trim();
    if (!name) {
      editorError.textContent = "Enter a vendor name.";
      nameField.focus();
      return;
    }
    const rates = [...rows.children].map((row) => [
      Math.round(row.querySelector("[data-rate-value]").valueAsNumber * 100),
      row.querySelector("[data-rate-cost]").valueAsNumber,
    ]);
    if (!rates.length) {
      editorError.textContent = "Add at least one voucher rate.";
      addRate.focus();
      return;
    }
    if (!rates.every(([cents, cost]) => isPositiveInteger(cents) && isPositiveInteger(cost))) {
      editorError.textContent = "Enter a positive euro amount and a positive whole point cost for every rate.";
      return;
    }

    const id = editing?.id ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
    const vendor = { id, name, type: typeField.value.trim(), rates: rates.sort(([a], [b]) => a - b) };
    const updated = editing ? vendors.map((item) => item.id === id ? vendor : item) : [...vendors, vendor];
    dialog.close();
    onSave(updated, editing ? `Saved ${name}.` : `Added ${name}.`, id);
  });

  for (const id of ["close-editor", "cancel-editor"]) {
    dialog.querySelector(`#${id}`).addEventListener("click", () => dialog.close());
  }

  askRemove.addEventListener("click", () => {
    dialog.querySelector("#remove-description").textContent = `Remove ${editing.name} and its voucher rates from this catalog?`;
    changeConfirmation(true);
    keepVendor.focus();
  });

  keepVendor.addEventListener("click", () => {
    changeConfirmation(false);
    askRemove.focus();
  });

  dialog.querySelector("#remove-vendor").addEventListener("click", () => {
    const vendors = currentCatalog();
    if (!vendors) return;
    dialog.close();
    onSave(vendors.filter(({ id }) => id !== editing.id), `Removed ${editing.name}.`);
  });

  return function openEditor(vendor) {
    editing = vendor;
    title.textContent = vendor ? `Edit ${vendor.name}` : "Add vendor";
    nameField.value = vendor?.name ?? "";
    typeField.value = vendor?.type ?? "";
    askRemove.hidden = !vendor;
    editorError.textContent = "";
    changeConfirmation(false);
    rows.replaceChildren();
    for (const rate of vendor?.rates.length ? vendor.rates : [[]]) addRow(rate);
    labelRates();
    dialog.showModal();
    nameField.focus();
  };
}
