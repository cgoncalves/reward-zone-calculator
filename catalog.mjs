const addedMastercardRates = [[20, 23], [1000, 1171]];
const mastercard500PointCost = 584;

// List the defaults in euros and store face values as integer cents.
const defaultCatalog = [
  {
    id: "amazon",
    name: "Amazon",
    type: "Gift card",
    rates: [
      [5, 7], [10, 13], [15, 18], [20, 24], [25, 30], [50, 59],
      [75, 88], [100, 117], [150, 175], [200, 233], [250, 291], [500, 582],
    ],
  },
  {
    id: "mastercard",
    name: "Mastercard",
    type: "Prepaid card",
    rates: [
      [25, 29], [50, 57], [100, 113], [150, 169], [200, 226],
      [250, 279], [350, 399], [500, mastercard500PointCost], [750, 878],
      ...addedMastercardRates,
    ],
  },
].map((vendor) => ({
  ...vendor,
  rates: vendor.rates.sort(([a], [b]) => a - b).map(([euros, cost]) => [euros * 100, cost]),
}));

export const catalogStorageKey = "reward-zone.catalog.v4";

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

  for (const version of [3, 2, 1]) {
    const previous = readSavedCatalog(`reward-zone.catalog.v${version}`);
    if (!previous) continue;
    const updated = previous.map((vendor) =>
      vendor.id === "mastercard" ? migrateMastercard(vendor, version) : vendor,
    );
    saveCatalog(updated);
    return updated;
  }
  return defaultCatalog;
}

function migrateMastercard(vendor, version) {
  const rates = vendor.rates
    .filter(([value, cost]) => value !== 60_000 || cost !== 584)
    .map(([value, cost]) => [value, version < 3 && value === 50_000 && cost === 460 ? mastercard500PointCost : cost]);
  if (version === 1) {
    for (const [euros, cost] of addedMastercardRates) {
      const value = euros * 100;
      if (!rates.some(([existingValue]) => existingValue === value)) rates.push([value, cost]);
    }
    rates.sort(([a], [b]) => a - b);
  }
  return { ...vendor, rates };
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
