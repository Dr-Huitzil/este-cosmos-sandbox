/**
 * Shared constants for Este Cosmos.
 */

export const DATE_RANGES = [
  { label: "7 Days (Weekly)", value: "7" },
  { label: "14 Days (Biweekly)", value: "14" },
  { label: "30 Days", value: "30" },
  { label: "90 Days", value: "90" },
  { label: "180 Days", value: "180" },
  { label: "1 Year", value: "365" },
  { label: "All Time", value: "all" },
];

export const DEFAULT_LOW_TIRE_PSI = 32;
export const LOW_TIRE_PSI = DEFAULT_LOW_TIRE_PSI;
export const DEFAULT_OIL_INTERVAL_MILES = 5000;
export const DEFAULT_TIRE_ROTATION_INTERVAL_MILES = 7500;
export const FUEL_TYPES = ["Gasoline", "Premium", "Diesel", "Hybrid", "E85"];

export const VEHICLE_SPEC_FIELDS = [
  {
    key: "oilType",
    label: "OIL TYPE",
    placeholder: "0W-20 Full Synthetic",
    maxLength: 80,
  },
  {
    key: "oilCapacity",
    label: "OIL CAPACITY",
    placeholder: "4.7 qt / 4.5 L",
    maxLength: 40,
  },
  {
    key: "oilFilterNumber",
    label: "OIL FILTER #",
    placeholder: "15400-PLM-A02 / XG7317",
    maxLength: 80,
  },
  {
    key: "airFilterNumber",
    label: "AIR FILTER #",
    placeholder: "Wix WA10233",
    maxLength: 80,
  },
  {
    key: "cabinFilterNumber",
    label: "CABIN FILTER #",
    placeholder: "Fram CF10134",
    maxLength: 80,
  },
  {
    key: "tireSize",
    label: "TIRE SIZE",
    placeholder: "225/45R17",
    maxLength: 40,
  },
  {
    key: "wiperBlades",
    label: "WIPER BLADES",
    placeholder: '26" Driver / 16" Pass.',
    maxLength: 60,
  },
  {
    key: "vehicleNotes",
    label: "OTHER SPECS & NOTES",
    placeholder: "Spark plugs, coolant type, lug torque, VIN...",
    maxLength: 500,
    multiline: true,
  },
];
