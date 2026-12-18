// List the defaults in euros and store face values as integer cents.
const defaultCatalog = [
  {
    id: "amazon",
    name: "Amazon",
    type: "Gift card",
    rates: [
      [5, 7], [10, 13], [15, 18], [20, 24], [25, 30], [50, 59],
      [75, 88], [100, 117], [150, 174], [200, 232], [250, 290], [500, 578],
    ],
  },
  {
    id: "mastercard",
    name: "Mastercard",
    type: "Prepaid card",
    rates: [
      [20, 23], [25, 29], [50, 57], [100, 112], [150, 168], [200, 224],
      [250, 278], [350, 396], [400, 458], [500, 581], [750, 873], [1000, 1164],
    ],
  },
].map((vendor) => ({
  ...vendor,
  rates: vendor.rates.map(([euros, cost]) => [euros * 100, cost]),
}));

// Match the previous bundled costs before upgrading stored rates.
const previousDefaultCosts = {
  amazon: new Map([[15_000, 175], [20_000, 233], [25_000, 291], [50_000, 582]]),
  mastercard: new Map([
    [10_000, 113], [15_000, 169], [20_000, 226], [25_000, 279],
    [35_000, 399], [50_000, 584], [75_000, 878], [100_000, 1171],
  ]),
};

export const catalogStorageKey = "reward-zone.catalog.v5";

export function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isVendor(vendor) {
  return vendor && typeof vendor.id === "string" && typeof vendor.name === "string" &&
    vendor.name.trim() && typeof vendor.type === "string" && Array.isArray(vendor.rates) &&
    vendor.rates.every((rate) =>
      Array.isArray(rate) && isPositiveInteger(rate[0]) && isPositiveInteger(rate[1]),
    );
}

function readSavedCatalog(key) {
  try {
    const catalog = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(catalog) && catalog.every(isVendor)) return catalog;
  } catch {
    // An unreadable or inaccessible saved catalog cannot be used.
  }
  return null;
}

export function loadCatalog() {
  const saved = readSavedCatalog(catalogStorageKey);
  if (saved) return saved;

  for (const version of [4, 3, 2, 1]) {
    const previous = readSavedCatalog(`reward-zone.catalog.v${version}`);
    if (!previous) continue;
    const updated = previous.map((vendor) => migrateVendor(vendor, version));
    saveCatalog(updated);
    return updated;
  }
  return defaultCatalog;
}

function migrateVendor(vendor, version) {
  const bundledVendor = defaultCatalog.find(({ id }) => id === vendor.id);
  if (!bundledVendor) return vendor;

  const previousCosts = previousDefaultCosts[vendor.id];
  const currentCosts = new Map(bundledVendor.rates);
  const previousRates = vendor.id === "mastercard" && version < 4
    ? migrateLegacyMastercardRates(vendor.rates, version)
    : vendor.rates;
  const rates = previousRates.map(([value, cost]) => [
    value, previousCosts.get(value) === cost ? currentCosts.get(value) : cost,
  ]);

  if (vendor.id === "mastercard" && !rates.some(([value]) => value === 40_000)) {
    rates.push([40_000, currentCosts.get(40_000)]);
  }
  rates.sort(([a], [b]) => a - b);
  return { ...vendor, rates };
}

function migrateLegacyMastercardRates(previousRates, version) {
  const rates = previousRates
    .filter(([value, cost]) => value !== 60_000 || cost !== 584)
    .map(([value, cost]) => [value, version < 3 && value === 50_000 && cost === 460 ? 584 : cost]);
  if (version === 1) {
    for (const [value, cost] of [[2_000, 23], [100_000, 1171]]) {
      if (!rates.some(([existingValue]) => existingValue === value)) rates.push([value, cost]);
    }
  }
  return rates;
}

export function saveCatalog(vendors) {
  try {
    localStorage.setItem(catalogStorageKey, JSON.stringify(vendors));
    return true;
  } catch {
    return false;
  }
}

export function vendorOffers({ id, rates }) {
  return rates.map(([value, cost]) => ({ vendorId: id, value: BigInt(value), cost }));
}
