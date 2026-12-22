/**
 * Validation and CSV serialization utilities for fleet backup/export.
 */
import { VEHICLE_SPEC_FIELDS } from "./constants";

const isFiniteInRange = (val, min, max) =>
  typeof val === "number" && Number.isFinite(val) && val >= min && val <= max;

const cleanString = (val, maxLen = 500) =>
  typeof val === "string" ? val.trim().slice(0, maxLen) : "";

const isValidDateStr = (val) =>
  typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val.trim());

export function validateVehicleRecord(raw) {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id.trim()) {
    return null;
  }
  const make = cleanString(raw.make, 50);
  const model = cleanString(raw.model, 50);
  const year = Number(raw.year);
  if (!make || !model || !Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 2) {
    return null;
  }
  const record = {
    make,
    model,
    year,
    name: cleanString(raw.name, 80) || `${year} ${make} ${model}`,
  };
  if (isFiniteInRange(Number(raw.oilIntervalMiles), 500, 100_000)) {
    record.oilIntervalMiles = Math.round(Number(raw.oilIntervalMiles));
  }
  if (isFiniteInRange(Number(raw.tireRotationIntervalMiles), 500, 100_000)) {
    record.tireRotationIntervalMiles = Math.round(Number(raw.tireRotationIntervalMiles));
  }
  if (isFiniteInRange(Number(raw.targetPsi), 10, 150)) {
    record.targetPsi = Number(raw.targetPsi);
  }
  if (raw.tankCapacity !== null && raw.tankCapacity !== undefined && isFiniteInRange(Number(raw.tankCapacity), 0.1, 500)) {
    record.tankCapacity = Number(raw.tankCapacity);
  }
  if (typeof raw.fuelType === "string") {
    record.fuelType = cleanString(raw.fuelType, 40);
  }
  if (raw.latestOdometer !== null && raw.latestOdometer !== undefined && isFiniteInRange(Number(raw.latestOdometer), 0, 9_999_999)) {
    record.latestOdometer = Number(raw.latestOdometer);
  }
  if (raw.averageMpg !== undefined && raw.averageMpg !== null) {
    record.averageMpg = String(raw.averageMpg).slice(0, 16);
  }
  for (const field of VEHICLE_SPEC_FIELDS) {
    if (typeof raw[field.key] === "string") {
      record[field.key] = cleanString(raw[field.key], field.maxLength);
    }
  }
  return record;
}

export function validateSubcollectionRecord(subName, raw) {
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string" || !raw.id.trim()) {
    return null;
  }

  switch (subName) {
    case "fuelEntries": {
      const odometer = Number(raw.odometer);
      const fuelQuantity = Number(raw.fuelQuantity);
      if (
        !isValidDateStr(raw.day) ||
        !isFiniteInRange(odometer, 0, 9_999_999) ||
        !isFiniteInRange(fuelQuantity, 0.001, 9_999)
      ) {
        return null;
      }
      const totalPrice = Number(raw.totalPrice);
      const fuelPrice = Number(raw.fuelPrice);
      const mileage = Number(raw.mileage);
      return {
        day: cleanString(raw.day, 20),
        odometer: Math.round(odometer),
        fuelQuantity,
        totalPrice: isFiniteInRange(totalPrice, 0, 999_999) ? totalPrice : 0,
        fuelPrice: isFiniteInRange(fuelPrice, 0, 999) ? fuelPrice : 0,
        gasStation: cleanString(raw.gasStation, 100),
        notes: cleanString(raw.notes, 500),
        isFull: Boolean(raw.isFull),
        mileage: isFiniteInRange(mileage, 0, 999) ? mileage : 0,
      };
    }

    case "serviceEntries": {
      const odometerReading = Number(raw.odometerReading);
      const totalCost = Number(raw.totalCost);
      if (
        !isValidDateStr(raw.date) ||
        !isFiniteInRange(odometerReading, 0, 9_999_999) ||
        !isFiniteInRange(totalCost, 0, 999_999)
      ) {
        return null;
      }
      const reimbursable = Boolean(raw.reimbursable);
      const reimbursementAmount = Number(raw.reimbursementAmount);
      return {
        date: cleanString(raw.date, 30),
        odometerReading: Math.round(odometerReading),
        serviceType: cleanString(raw.serviceType, 100) || "Other",
        description: cleanString(raw.description, 500),
        totalCost,
        provider: cleanString(raw.provider, 100),
        reimbursable,
        reimbursementAmount:
          reimbursable && isFiniteInRange(reimbursementAmount, 0, 999_999)
            ? reimbursementAmount
            : 0,
      };
    }

    case "tirePressureEntries": {
      const fl = Number(raw.frontLeft);
      const fr = Number(raw.frontRight);
      const rl = Number(raw.rearLeft);
      const rr = Number(raw.rearRight);
      if (
        !isValidDateStr(raw.date) ||
        [fl, fr, rl, rr].some((v) => !isFiniteInRange(v, 0, 200))
      ) {
        return null;
      }
      return {
        date: cleanString(raw.date, 40),
        frontLeft: fl,
        frontRight: fr,
        rearLeft: rl,
        rearRight: rr,
        unit: "PSI",
      };
    }

    case "reclaimEntries": {
      const amount = Number(raw.amount);
      if (!isValidDateStr(raw.day) || !isFiniteInRange(amount, 0.01, 99_999)) {
        return null;
      }
      return {
        day: cleanString(raw.day, 20),
        amount,
        description: cleanString(raw.description, 500),
      };
    }

    case "maintenanceItems": {
      const name = cleanString(raw.name, 80);
      if (!name) return null;
      const intervalMiles = raw.intervalMiles !== null && raw.intervalMiles !== undefined ? Number(raw.intervalMiles) : null;
      const lastServiceOdometer = raw.lastServiceOdometer !== null && raw.lastServiceOdometer !== undefined ? Number(raw.lastServiceOdometer) : null;
      return {
        name,
        intervalMiles: isFiniteInRange(intervalMiles, 100, 500_000) ? Math.round(intervalMiles) : null,
        lastServiceOdometer: isFiniteInRange(lastServiceOdometer, 0, 9_999_999) ? Math.round(lastServiceOdometer) : null,
        dueDate: cleanString(raw.dueDate, 20),
        notes: cleanString(raw.notes, 300),
      };
    }

    default:
      return null;
  }
}

export function validateBackupPayload(parsed) {
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.vehicles)) {
    throw new Error("Invalid backup format: expected a vehicles array.");
  }

  const vehicles = [];
  let skippedCount = 0;

  for (const rawVehicle of parsed.vehicles) {
    const validatedVehicle = validateVehicleRecord(rawVehicle);
    if (!validatedVehicle) {
      skippedCount += 1;
      continue;
    }

    const subcollections = {};
    for (const subName of [
      "fuelEntries",
      "serviceEntries",
      "tirePressureEntries",
      "reclaimEntries",
      "maintenanceItems",
    ]) {
      const items = Array.isArray(rawVehicle[subName]) ? rawVehicle[subName] : [];
      const validItems = [];
      for (const item of items) {
        const validated = validateSubcollectionRecord(subName, item);
        if (!validated) {
          skippedCount += 1;
          continue;
        }
        validItems.push({ id: item.id.trim(), data: { ...validated, vehicleId: rawVehicle.id.trim() } });
      }
      subcollections[subName] = validItems;
    }

    vehicles.push({ id: rawVehicle.id.trim(), data: validatedVehicle, subcollections });
  }

  return { vehicles, skippedCount };
}

export function escapeCsvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  let text = String(value);
  // Neutralize spreadsheet formula injection on untrusted string values
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsv(headers, rows) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  return [headerLine, ...dataLines].join("\r\n");
}
