/**
 * Calculates MPG for a given fuel entry considering partial fill-ups
 * MPG is only calculated on 'Full' fill-ups, representing efficiency
 * since the last 'full' fill-up
 *
 * @param {{ odometer: number, fuelQuantity: number, isFull: boolean}} currentEntry
 * @param {Array<{ odometer: number, fuelQuantity: number, isFull: boolean, day: string}>} allEntries
 * @returns {number}
 */

export function calculateMPG(currentEntry, allEntries) {
  if (!currentEntry || !currentEntry.isFull) return 0;

  // Sort by odometer descending so partial fill-ups between full tanks
  // are accumulated accurately even for same-day or out-of-order logs.
  const sorted = [...allEntries].sort((a, b) => {
    const odoDiff = (b.odometer || 0) - (a.odometer || 0);
    if (odoDiff !== 0) return odoDiff;
    return parseLocalDate(b.day).getTime() - parseLocalDate(a.day).getTime();
  });

  let totalFuel = currentEntry.fuelQuantity;
  let prevFullEntry = null;

  for (const entry of sorted) {
    if (currentEntry.id && entry.id === currentEntry.id) continue;
    if ((entry.odometer || 0) >= (currentEntry.odometer || 0)) continue;

    if (entry.isFull) {
      prevFullEntry = entry;
      break;
    }
    // Only add partial fill-ups to the total fuel
    totalFuel += entry.fuelQuantity;
  }

  if (!prevFullEntry || totalFuel <= 0) return 0;

  const distance = currentEntry.odometer - prevFullEntry.odometer;
  if (distance <= 0) return 0;

  return Number((distance / totalFuel).toFixed(2));
}

/**
 * Precomputes MPG for every entry in O(n log n) time using a single ascending odometer pass.
 * Returns a Map keyed by `entry.id ?? entry` matching `calculateMPG(entry, entries)`.
 *
 * @param {Array<{ id?: string, odometer: number, fuelQuantity: number, isFull: boolean, day: string }>} entries
 * @returns {Map<string|object, number>}
 */
export function buildMpgMap(entries) {
  const map = new Map();
  if (!Array.isArray(entries) || entries.length === 0) return map;

  const sorted = [...entries].sort((a, b) => {
    const odoDiff = (a.odometer || 0) - (b.odometer || 0);
    if (odoDiff !== 0) return odoDiff;
    return parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime();
  });

  let lastFullEntry = null;
  let pendingPartialFuel = 0;

  for (const entry of sorted) {
    const key = entry.id ?? entry;
    if (!entry.isFull) {
      pendingPartialFuel += entry.fuelQuantity || 0;
      map.set(key, 0);
      continue;
    }

    const totalFuel = (entry.fuelQuantity || 0) + pendingPartialFuel;
    const distance = lastFullEntry ? (entry.odometer || 0) - (lastFullEntry.odometer || 0) : 0;
    const mpg =
      lastFullEntry && distance > 0 && totalFuel > 0
        ? Number((distance / totalFuel).toFixed(2))
        : 0;

    map.set(key, mpg);
    lastFullEntry = entry;
    pendingPartialFuel = 0;
  }

  return map;
}

/**
 * Calculates overall full-to-full average MPG across a set of fuel entries.
 * Returns "0" when fewer than two full fill-ups exist or fuel total is 0.
 *
 * @param {Array<{ id?: string, odometer: number, fuelQuantity: number, isFull: boolean, day: string }>} entries
 * @returns {string}
 */
export function calculateAverageMPG(entries) {
  if (!Array.isArray(entries) || entries.length < 2) return "0";

  const sorted = [...entries].sort((a, b) => {
    const dDiff = parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime();
    if (dDiff !== 0) return dDiff;
    return (a.odometer || 0) - (b.odometer || 0);
  });

  const firstFullIndex = sorted.findIndex((e) => e.isFull);
  let lastFullIndex = -1;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].isFull) {
      lastFullIndex = i;
      break;
    }
  }

  if (firstFullIndex === -1 || lastFullIndex <= firstFullIndex) return "0";

  const firstFull = sorted[firstFullIndex];
  const lastFull = sorted[lastFullIndex];

  let totalFuel = 0;
  for (let i = firstFullIndex + 1; i <= lastFullIndex; i++) {
    totalFuel += sorted[i].fuelQuantity || 0;
  }

  const distance = (lastFull.odometer || 0) - (firstFull.odometer || 0);
  if (totalFuel <= 0 || distance <= 0) return "0";
  return (distance / totalFuel).toFixed(1);
}

/**
 * Parses a date string (YYYY-MM-DD) into a local Date object.
 * new Date('YYYY-MM-DD') defaults to UTC midnight, which shift back a day
 * in many timezones. This helper parses manually to preserve the local day.
 * @param {string} dateStr
 * @returns {Date}
 */
export function parseLocalDate(dateStr) {
  if (!dateStr) return new Date(0);
  if (typeof dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split("-").map(Number);
    // months are 0-indexed in JS Date constructor
    return new Date(year, month - 1, day);
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
}

/**
 * Returns today's date (or a given Date) formatted as local YYYY-MM-DD.
 * @param {Date} [date]
 * @returns {string}
 */
export function getLocalDateString(date = new Date()) {
  return date.toLocaleDateString("en-CA");
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/**
 * Formats a number to USD currency
 * @param {number} amount
 * @return {string}
 */
export function formatCurrency(amount) {
  return currencyFormatter.format(amount);
}

/**
 * Sorts fuel entries newest-first by day
 * @param {Array<{ day: string}>} entries
 * @returns {Array}
 */
export function sortFuelEntries(entries) {
  return [...entries].sort((a, b) => {
    const dDiff = parseLocalDate(b.day).getTime() - parseLocalDate(a.day).getTime();
    if (dDiff !== 0) return dDiff;
    return (b.odometer || 0) - (a.odometer || 0);
  });
}

/**
 * Calculates health percentage (0-100) for a given maintenance type based on
 * milage driven since the last service
 *
 * IMPORTANT: Both arrays must be pre-sorted newest first before calling
 *  - sortedServices: sorted by `date` descending
 *  - sortedFuelEntries: sorted by `date` descending
 *
 * pre-sorting once at the call site (useMemo) and passing sorted arrays here
 * avoids redundancy 0(n log n) sorts on every render
 *
 * @param {Array} sortedServices - service entries, newest-first by date
 * @param {string} type          - service type to match (eg 'oil change')
 * @param {number} interval      - recommended service interval in miles
 * @param {Array} sortedFuelEntries - fuel entries, newest first by day
 * @returns {number}
 */
export function calculateHealth(
  sortedServices,
  type,
  interval,
  sortedFuelEntries,
) {
  if (sortedServices.length === 0 || sortedFuelEntries.length === 0) return 100;
  // Arrays are pre-sorted newest-first - Array.find() get the most recent match in O(n)
  const lastService = sortedServices.find((s) => s.serviceType === type);
  if (!lastService) return 100;
  // First entry is the newest odometer reading
  const currentOdo =
    sortedFuelEntries[0]?.odometer ?? lastService.odometerReading;
  const milesSince = currentOdo - lastService.odometerReading;
  return Math.max(0, Math.round(100 - (milesSince / interval) * 100));
}

/**
 * Helper — validate that a user photo URL comes from a trusted Google domain.
 * @param {string} url
 * @returns {boolean}
 */
export function isSafePhotoURL(url) {
  if (!url) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return (
      protocol === "https:" &&
      /\.(google|googleusercontent|googleapis|githubusercontent)\.com$/.test(hostname)
    );
  } catch {
    return false;
  }
}
