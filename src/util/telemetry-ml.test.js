import { describe, it, expect } from "vitest";
import {
  analyzeTelemetry,
  buildStationCanonicalMap,
  buildTelemetrySequence,
  normalizeStationName,
  sanitizeFuelEntries,
  scoreSingleFillUp,
} from "./telemetry-ml";

function addDays(baseIso, offsetDays) {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
    dt.getDate(),
  ).padStart(2, "0")}`;
}

function buildSteadySeries({ count = 12, startDate = "2026-01-01", startOdo = 100000, mpg = 26, gal = 10, gapDays = 4, station = "StationA" }) {
  const entries = [];
  let odo = startOdo;
  for (let i = 0; i < count; i++) {
    entries.push({
      id: `f-${i}`,
      day: addDays(startDate, i * gapDays),
      odometer: odo,
      fuelQuantity: gal,
      fuelPrice: 4.5,
      totalPrice: Number((gal * 4.5).toFixed(2)),
      gasStation: station,
      isFull: true,
    });
    odo += Math.round(gal * mpg);
  }
  return entries;
}

describe("sanitizeFuelEntries", () => {
  it("drops malformed entries without odometer, volume, or date", () => {
    const { valid, malformedCount } = sanitizeFuelEntries([
      { id: "bad-1", mileage: 0 },
      { id: "bad-2", day: "2026-01-01", odometer: 100, fuelQuantity: 0, isFull: true },
      { id: "bad-3", day: "invalid", odometer: 100, fuelQuantity: 8, isFull: true },
      { id: "ok-1", day: "2026-01-02", odometer: 1000, fuelQuantity: 10, totalPrice: 45, isFull: true },
    ]);
    expect(malformedCount).toBe(3);
    expect(valid).toHaveLength(1);
    expect(valid[0].fuelPrice).toBe(4.5);
  });
});

describe("station canonicalization", () => {
  it("folds minor typos into the dominant station name without merging distinct brands", () => {
    const entries = [
      ...Array.from({ length: 15 }, () => ({ gasStation: "Fastrip" })),
      { gasStation: "Fastrp" },
      { gasStation: "Fatrip" },
      { gasStation: "Pilot" },
      { gasStation: "Chevron" },
    ];
    const map = buildStationCanonicalMap(entries);
    expect(normalizeStationName("Fastrp", map)).toBe("Fastrip");
    expect(normalizeStationName("Fatrip", map)).toBe("Fastrip");
    expect(normalizeStationName("Pilot", map)).toBe("Pilot");
    expect(normalizeStationName("Chevron", map)).toBe("Chevron");
  });
});

describe("buildTelemetrySequence", () => {
  it("sorts unsorted logs chronologically and accumulates partial fill-ups into the next full tank", () => {
    const entries = [
      { id: "c", day: "2026-01-05", odometer: 10300, fuelQuantity: 7, isFull: true, fuelPrice: 4 },
      { id: "a", day: "2026-01-01", odometer: 10000, fuelQuantity: 10, isFull: true, fuelPrice: 4 },
      { id: "b", day: "2026-01-03", odometer: 10150, fuelQuantity: 5, isFull: false, fuelPrice: 4 },
    ];
    const { records } = buildTelemetrySequence(entries);
    expect(records.map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(records[2].totalFuel).toBe(12);
    expect(records[2].mpg).toBe(25);
    expect(records[2].partialsIncluded).toBe(1);
  });
});

describe("analyzeTelemetry artifact filtering & anomaly scoring", () => {
  it("detects paired pump click-off spikes without corrupting the baseline", () => {
    const base = buildSteadySeries({ count: 12, mpg: 26, gal: 10 });
    const last = base[base.length - 1];
    // High spike followed immediately by low spike whose combined MPG = (280+120)/(4.3+10.5) = 27.0
    const spiked = [
      ...base,
      {
        id: "spike-hi",
        day: addDays(last.day, 3),
        odometer: last.odometer + 280,
        fuelQuantity: 4.3,
        fuelPrice: 4.5,
        totalPrice: 19.35,
        gasStation: "StationA",
        isFull: true,
      },
      {
        id: "spike-lo",
        day: addDays(last.day, 4),
        odometer: last.odometer + 400,
        fuelQuantity: 10.5,
        fuelPrice: 4.5,
        totalPrice: 47.25,
        gasStation: "StationA",
        isFull: true,
      },
      {
        id: "after-ok",
        day: addDays(last.day, 8),
        odometer: last.odometer + 660,
        fuelQuantity: 10.0,
        fuelPrice: 4.5,
        totalPrice: 45.0,
        gasStation: "StationA",
        isFull: true,
      },
    ];

    const res = analyzeTelemetry(spiked, { vehicle: { tankCapacity: 15 } });
    expect(res.entryById.get("spike-hi").status).toBe("artifact");
    expect(res.entryById.get("spike-hi").artifact.type).toBe("pump_clickoff");
    expect(res.entryById.get("spike-lo").status).toBe("artifact");
    expect(res.entryById.get("after-ok").status).toBe("optimal");
  });

  it("detects missed fill-ups from impossible tank range and large day gaps", () => {
    const base = buildSteadySeries({ count: 10, mpg: 25, gal: 10 });
    const last = base[base.length - 1];
    const entries = [
      ...base,
      {
        id: "missed",
        day: addDays(last.day, 17),
        odometer: last.odometer + 560,
        fuelQuantity: 12,
        fuelPrice: 5.0,
        totalPrice: 60,
        gasStation: "StationA",
        isFull: true,
      },
    ];

    const res = analyzeTelemetry(entries, { vehicle: { tankCapacity: 15 } });
    const missed = res.entryById.get("missed");
    expect(missed.status).toBe("artifact");
    expect(missed.artifact.type).toBe("missed_fillup");
  });

  it("keeps highway road trips optimal instead of flagging high miles/day", () => {
    const base = buildSteadySeries({ count: 14, mpg: 25.5, gal: 10, gapDays: 4 });
    const last = base[base.length - 1];
    const roadTrip = [
      ...base,
      {
        id: "trip-1",
        day: addDays(last.day, 1),
        odometer: last.odometer + 280,
        fuelQuantity: 10.5,
        fuelPrice: 4.5,
        totalPrice: 47.25,
        gasStation: "Pilot",
        isFull: true,
      },
      {
        id: "trip-2",
        day: addDays(last.day, 1),
        odometer: last.odometer + 580,
        fuelQuantity: 11.0,
        fuelPrice: 4.5,
        totalPrice: 49.5,
        gasStation: "Pilot",
        isFull: true,
      },
    ];

    const res = analyzeTelemetry(roadTrip, { vehicle: { tankCapacity: 15 } });
    expect(res.entryById.get("trip-1").status).toBe("optimal");
    expect(res.entryById.get("trip-2").status).toBe("optimal");
  });

  it("scores an entry sitting right at the vehicle average as optimal with near-zero score", () => {
    const base = buildSteadySeries({ count: 12, mpg: 25.5, gal: 10.5, gapDays: 4 });
    const last = base[base.length - 1];
    const avgEntry = scoreSingleFillUp(
      {
        day: addDays(last.day, 4),
        odometer: last.odometer + 268,
        fuelQuantity: 10.5,
        fuelPrice: 5.35,
        totalPrice: 56.18,
        gasStation: "StationA",
        isFull: true,
      },
      base,
      { vehicle: { tankCapacity: 15 } },
    );
    expect(avgEntry.status).toBe("optimal");
    expect(avgEntry.score).toBeLessThan(0.5);
  });

  it("flags a genuine sustained efficiency drop on the latest fill-up", () => {
    const base = buildSteadySeries({ count: 12, mpg: 26, gal: 10 });
    const last = base[base.length - 1];
    const drop = scoreSingleFillUp(
      {
        day: addDays(last.day, 4),
        odometer: last.odometer + 160,
        fuelQuantity: 10,
        fuelPrice: 4.5,
        totalPrice: 45,
        isFull: true,
      },
      base,
      { vehicle: { tankCapacity: 15 } },
    );
    expect(drop.status).toBe("degradation");
    expect(drop.mpg).toBe(16);
    expect(drop.score).toBeGreaterThan(2.5);
  });

  it("detects year-over-year efficiency decline and forecasts service ETAs", () => {
    const entries = [];
    let odo = 150000;
    // 2025 June-August around 28 MPG
    for (let m = 5; m <= 7; m++) {
      for (let k = 0; k < 4; k++) {
        entries.push({
          id: `y25-${m}-${k}`,
          day: `2025-0${m + 1}-${String(3 + k * 6).padStart(2, "0")}`,
          odometer: odo,
          fuelQuantity: 10,
          fuelPrice: 4.5,
          totalPrice: 45,
          gasStation: "Fastrip",
          isFull: true,
        });
        odo += 280;
      }
    }
    // 2026 June-August around 24.5 MPG
    for (let m = 5; m <= 7; m++) {
      for (let k = 0; k < 4; k++) {
        entries.push({
          id: `y26-${m}-${k}`,
          day: `2026-0${m + 1}-${String(3 + k * 6).padStart(2, "0")}`,
          odometer: odo,
          fuelQuantity: 10,
          fuelPrice: 5.5,
          totalPrice: 55,
          gasStation: "Fastrip",
          isFull: true,
        });
        odo += 245;
      }
    }

    const res = analyzeTelemetry(entries, {
      vehicle: { tankCapacity: 15, oilIntervalMiles: 5000 },
      serviceEntries: [
        {
          id: "oil-1",
          serviceType: "Oil Change",
          date: "2026-06-01",
          odometerReading: odo - 5500,
        },
      ],
      referenceDate: new Date(2026, 7, 25),
    });

    expect(res.drift.trendStatus).toBe("declining");
    expect(res.drift.yoYDeltaPct).toBeLessThan(-10);
    expect(res.forecast).not.toBeNull();
    expect(res.forecast.oilServiceRemainingMiles).toBeLessThan(0);
    expect(res.forecast.oilServiceEtaDays).toBeLessThan(0);
    expect(res.forecast.projectedMonthlyFuelSpend).toBeGreaterThan(0);
  });

  it("handles partial and early calibrating fills gracefully", () => {
    const partial = scoreSingleFillUp(
      { day: "2026-01-05", odometer: 10100, fuelQuantity: 4, isFull: false },
      [],
    );
    expect(partial.status).toBe("partial");

    const few = buildSteadySeries({ count: 3, mpg: 25, gal: 10 });
    const early = scoreSingleFillUp(
      { day: "2026-01-20", odometer: 10800, fuelQuantity: 10, isFull: true },
      few,
    );
    expect(early.status).toBe("calibrating");
  });
});
