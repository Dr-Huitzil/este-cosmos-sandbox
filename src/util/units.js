/**
 * Pure unit conversion and formatting helpers.
 * Canonical stored units in Firestore are miles, gallons, PSI, and USD.
 */

export const UNIT_SYSTEMS = [
  { id: "imperial", label: "IMPERIAL", description: "mi / gal / PSI" },
  { id: "metric", label: "METRIC", description: "km / L / bar" },
];

export const MILES_TO_KM = 1.609344;
export const GALLONS_TO_LITERS = 3.785411784;
export const MPG_TO_KM_PER_L = MILES_TO_KM / GALLONS_TO_LITERS;
export const PSI_TO_BAR = 0.0689475729;

export function isValidUnitSystem(value) {
  return value === "imperial" || value === "metric";
}

export function distanceUnitLabel(unitSystem) {
  return unitSystem === "metric" ? "km" : "mi";
}

export function volumeUnitLabel(unitSystem) {
  return unitSystem === "metric" ? "L" : "gal";
}

export function efficiencyUnitLabel(unitSystem) {
  return unitSystem === "metric" ? "km/L" : "mpg";
}

export function pressureUnitLabel(unitSystem) {
  return unitSystem === "metric" ? "bar" : "PSI";
}

export function convertDistance(miles, unitSystem) {
  const value = Number(miles) || 0;
  return unitSystem === "metric" ? value * MILES_TO_KM : value;
}

export function formatDistance(miles, unitSystem) {
  const converted = convertDistance(miles, unitSystem);
  return Math.round(converted).toLocaleString();
}

export function convertVolume(gallons, unitSystem) {
  const value = Number(gallons) || 0;
  return unitSystem === "metric" ? value * GALLONS_TO_LITERS : value;
}

export function formatVolume(gallons, unitSystem) {
  const converted = convertVolume(gallons, unitSystem);
  const formatted = unitSystem === "metric" ? converted.toFixed(2) : Number(converted.toFixed(3));
  return `${formatted}${unitSystem === "metric" ? "L" : "g"}`;
}

export function convertEfficiency(mpg, unitSystem) {
  const value = Number(mpg) || 0;
  if (value <= 0) return 0;
  return unitSystem === "metric"
    ? Number((value * MPG_TO_KM_PER_L).toFixed(2))
    : Number(value.toFixed(2));
}

export function formatEfficiency(mpg, unitSystem, { decimals = null } = {}) {
  const value = convertEfficiency(mpg, unitSystem);
  if (value <= 0) return "0";
  const text = decimals !== null ? value.toFixed(decimals) : String(value);
  return `${text} ${efficiencyUnitLabel(unitSystem)}`;
}

export function convertPressure(psi, unitSystem) {
  const value = Number(psi) || 0;
  return unitSystem === "metric" ? value * PSI_TO_BAR : value;
}

export function formatPressure(psi, unitSystem, { includeUnit = true } = {}) {
  const converted = convertPressure(psi, unitSystem);
  const text = unitSystem === "metric" ? converted.toFixed(2) : String(Number(converted.toFixed(1)));
  return includeUnit ? `${text} ${pressureUnitLabel(unitSystem)}` : text;
}

export function convertPricePerVolume(pricePerGallon, unitSystem) {
  const value = Number(pricePerGallon) || 0;
  if (value <= 0) return 0;
  return unitSystem === "metric"
    ? Number((value / GALLONS_TO_LITERS).toFixed(3))
    : Number(value.toFixed(3));
}

export function convertCostPerDistance(costPerMile, unitSystem) {
  const value = Number(costPerMile) || 0;
  if (value <= 0) return 0;
  return unitSystem === "metric" ? value / MILES_TO_KM : value;
}
