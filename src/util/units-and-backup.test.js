import { describe, it, expect } from "vitest";
import {
  isValidUnitSystem,
  formatDistance,
  formatVolume,
  formatEfficiency,
  formatPressure,
  convertPricePerVolume,
  convertCostPerDistance,
} from "./units";
import {
  validateBackupPayload,
  escapeCsvCell,
  buildCsv,
} from "./backup-validation";

describe("units helpers", () => {
  it("validates supported unit systems", () => {
    expect(isValidUnitSystem("imperial")).toBe(true);
    expect(isValidUnitSystem("metric")).toBe(true);
    expect(isValidUnitSystem("kelvin")).toBe(false);
  });

  it("formats distance, volume, efficiency, and pressure in imperial and metric", () => {
    expect(formatDistance(100, "imperial")).toBe("100");
    expect(formatDistance(100, "metric")).toBe("161");

    expect(formatVolume(10, "imperial")).toBe("10g");
    expect(formatVolume(10, "metric")).toBe("37.85L");

    expect(formatEfficiency(30, "imperial", { decimals: 1 })).toBe("30.0 mpg");
    expect(formatEfficiency(30, "metric", { decimals: 1 })).toBe("12.8 km/L");

    expect(formatPressure(32, "imperial")).toBe("32 PSI");
    expect(formatPressure(32, "metric")).toBe("2.21 bar");
  });

  it("converts price per volume and cost per distance accurately", () => {
    expect(convertPricePerVolume(3.785, "imperial")).toBe(3.785);
    expect(convertPricePerVolume(3.785411784, "metric")).toBeCloseTo(1, 3);
    expect(convertCostPerDistance(1.609344, "metric")).toBeCloseTo(1, 5);
  });
});

describe("backup validation and CSV serialization", () => {
  it("validates valid records and skips malformed records", () => {
    const payload = {
      vehicles: [
        {
          id: "veh-1",
          make: "Toyota",
          model: "Camry",
          year: 2022,
          oilIntervalMiles: 6000,
          targetPsi: 35,
          oilType: "  0W-20 Full Synthetic  ",
          oilFilterNumber: "15400-PLM-A02",
          tireSize: "225/45R17",
          fuelEntries: [
            {
              id: "f-1",
              day: "2026-01-10",
              odometer: 12000,
              fuelQuantity: 10.5,
              totalPrice: 40.25,
              isFull: true,
              notes: "Highway",
            },
            { id: "bad-fuel", day: "nope", odometer: -5, fuelQuantity: 0 },
          ],
          serviceEntries: [
            {
              id: "s-1",
              date: "2026-01-15",
              odometerReading: 12100,
              serviceType: "Oil Change",
              totalCost: 65,
              reimbursable: true,
              reimbursementAmount: 20,
            },
          ],
          tirePressureEntries: [
            { id: "t-1", date: "2026-01-16", frontLeft: 34, frontRight: 34, rearLeft: 33, rearRight: 33 },
          ],
          reclaimEntries: [
            { id: "r-1", day: "2026-01-18", amount: 50, description: "Mileage deposit" },
            { id: "r-bad", day: "2026-01-18", amount: -10 },
          ],
        },
        { id: "bad-veh", make: "", model: "Broken", year: 1800 },
      ],
    };

    const result = validateBackupPayload(payload);
    expect(result.vehicles).toHaveLength(1);
    expect(result.vehicles[0].data.oilIntervalMiles).toBe(6000);
    expect(result.vehicles[0].data.oilType).toBe("0W-20 Full Synthetic");
    expect(result.vehicles[0].data.oilFilterNumber).toBe("15400-PLM-A02");
    expect(result.vehicles[0].data.tireSize).toBe("225/45R17");
    expect(result.vehicles[0].subcollections.fuelEntries).toHaveLength(1);
    expect(result.vehicles[0].subcollections.fuelEntries[0].data.notes).toBe("Highway");
    expect(result.vehicles[0].subcollections.reclaimEntries).toHaveLength(1);
    expect(result.skippedCount).toBe(3);
  });

  it("throws on invalid top-level payload", () => {
    expect(() => validateBackupPayload({})).toThrow(/Invalid backup format/i);
  });

  it("escapes CSV cells and neutralizes formula injection on strings", () => {
    expect(escapeCsvCell('Shell, "North"')).toBe('"Shell, ""North"""');
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell(-12.5)).toBe("-12.5");
    expect(buildCsv(["Date", "Memo"], [["2026-01-01", "Fill, full"]])).toBe(
      'Date,Memo\r\n2026-01-01,"Fill, full"',
    );
  });
});
