import {
  DEFAULT_OIL_INTERVAL_MILES,
  DEFAULT_TIRE_ROTATION_INTERVAL_MILES,
} from "./constants";
import { parseLocalDate } from "./fuel-utils";

const MS_PER_DAY = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIN_CALIBRATION_SAMPLES = 6;
const ROLLING_WINDOW_SIZE = 16;
const INTENSITY_WINDOW_SIZE = 40;
const MAX_INTENSITY_MPD = 400;
const MIN_MAD_MPG = 1.35;
const DAYS_PER_MONTH = 30.4375;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function median(values) {
  if (!values || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mad(values, center = median(values)) {
  if (!values || values.length === 0) return 0;
  return median(values.map((v) => Math.abs(v - center)));
}

function robustScale(values, center = median(values), floor = MIN_MAD_MPG) {
  return Math.max(mad(values, center) * 1.4826, floor);
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const prev = Array.from({ length: n + 1 }, (_, i) => i);
  const curr = new Array(n + 1);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Builds a conservative canonical station-name map to collapse obvious typos
 * (e.g. "Fastrp", "Fatrip" -> "Fastrip") when one spelling dominates (>= 5x).
 */
export function buildStationCanonicalMap(entries) {
  const counts = new Map();
  const display = new Map();

  for (const entry of entries || []) {
    const cleaned = String(entry?.gasStation ?? "")
      .trim()
      .replace(/\s+/g, " ");
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
    if (!display.has(key)) display.set(key, cleaned);
  }

  const ordered = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const map = new Map();

  for (const [key, count] of ordered) {
    let target = display.get(key);
    if (key.length >= 5) {
      for (const [canonKey, canonCount] of ordered) {
        if (canonKey === key || canonKey.length < 5) continue;
        if (canonCount < count * 5) break;
        if (canonKey[0] !== key[0]) continue;
        if (levenshtein(key, canonKey) <= 2) {
          target = display.get(canonKey);
          break;
        }
      }
    }
    map.set(key, target);
  }

  return map;
}

export function normalizeStationName(name, canonicalMap = null) {
  const cleaned = String(name ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!cleaned) return "";
  const key = cleaned.toLowerCase();
  if (canonicalMap && canonicalMap.has(key)) return canonicalMap.get(key);
  return cleaned;
}

/**
 * Filters out incomplete or corrupt fuel records so telemetry math stays safe offline.
 */
export function sanitizeFuelEntries(entries) {
  if (!Array.isArray(entries)) return { valid: [], malformedCount: 0 };
  const valid = [];
  let malformedCount = 0;

  for (const entry of entries) {
    const odometer = Number(entry?.odometer);
    const fuelQuantity = Number(entry?.fuelQuantity);
    const day = typeof entry?.day === "string" ? entry.day.trim() : "";

    if (
      !entry ||
      !Number.isFinite(odometer) ||
      odometer < 0 ||
      !Number.isFinite(fuelQuantity) ||
      fuelQuantity <= 0 ||
      !DATE_RE.test(day)
    ) {
      malformedCount += 1;
      continue;
    }

    const rawPrice = Number(entry.fuelPrice);
    const rawTotal = Number(entry.totalPrice);
    const fuelPrice =
      Number.isFinite(rawPrice) && rawPrice > 0
        ? rawPrice
        : Number.isFinite(rawTotal) && rawTotal > 0
          ? Number((rawTotal / fuelQuantity).toFixed(3))
          : 0;
    const totalPrice =
      Number.isFinite(rawTotal) && rawTotal > 0
        ? rawTotal
        : fuelPrice > 0
          ? Number((fuelPrice * fuelQuantity).toFixed(2))
          : 0;

    valid.push({
      ...entry,
      odometer,
      fuelQuantity,
      fuelPrice,
      totalPrice,
      day,
      isFull: Boolean(entry.isFull),
    });
  }

  return { valid, malformedCount };
}

/**
 * Sorts valid entries chronologically (odometer asc, day asc, id asc) and computes
 * accurate full-to-full features including accumulated partial fills.
 */
export function buildTelemetrySequence(entries) {
  const { valid, malformedCount } = sanitizeFuelEntries(entries);
  const canonicalMap = buildStationCanonicalMap(valid);

  const sorted = [...valid].sort((a, b) => {
    const odoDiff = a.odometer - b.odometer;
    if (odoDiff !== 0) return odoDiff;
    const dayDiff = a.day.localeCompare(b.day);
    if (dayDiff !== 0) return dayDiff;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });

  let prevFull = null;
  let accumFuel = 0;
  let accumCost = 0;
  let partialsCount = 0;
  const records = [];

  for (const entry of sorted) {
    const normalizedStation = normalizeStationName(entry.gasStation, canonicalMap);
    if (!entry.isFull) {
      accumFuel += entry.fuelQuantity;
      accumCost += entry.totalPrice;
      partialsCount += 1;
      records.push({
        id: entry.id,
        day: entry.day,
        odometer: entry.odometer,
        isFull: false,
        fuelQuantity: entry.fuelQuantity,
        totalFuel: entry.fuelQuantity,
        distance: 0,
        daysSinceFull: null,
        milesPerDay: null,
        mpg: 0,
        partialsIncluded: 0,
        gasStation: entry.gasStation || "",
        normalizedStation,
        fuelPrice: entry.fuelPrice,
        totalPrice: entry.totalPrice,
        segmentCost: entry.totalPrice,
        costPerMile: 0,
      });
      continue;
    }

    const totalFuel = Number((entry.fuelQuantity + accumFuel).toFixed(3));
    const segmentCost = Number((entry.totalPrice + accumCost).toFixed(2));
    let distance = 0;
    let daysSinceFull = null;
    let milesPerDay = null;
    let mpg = 0;
    let costPerMile = 0;

    if (prevFull) {
      distance = entry.odometer - prevFull.odometer;
      daysSinceFull = Math.max(
        0,
        Math.round(
          (parseLocalDate(entry.day).getTime() - parseLocalDate(prevFull.day).getTime()) /
            MS_PER_DAY,
        ),
      );
      if (distance > 0 && totalFuel > 0) {
        mpg = Number((distance / totalFuel).toFixed(2));
        milesPerDay = Number((distance / Math.max(daysSinceFull, 1)).toFixed(2));
        if (segmentCost > 0) {
          costPerMile = Number((segmentCost / distance).toFixed(4));
        }
      }
    }

    records.push({
      id: entry.id,
      day: entry.day,
      odometer: entry.odometer,
      isFull: true,
      fuelQuantity: entry.fuelQuantity,
      totalFuel,
      distance,
      daysSinceFull,
      milesPerDay,
      mpg,
      partialsIncluded: partialsCount,
      gasStation: entry.gasStation || "",
      normalizedStation,
      fuelPrice: entry.fuelPrice,
      totalPrice: entry.totalPrice,
      segmentCost,
      costPerMile,
    });

    prevFull = entry;
    accumFuel = 0;
    accumCost = 0;
    partialsCount = 0;
  }

  return { records, malformedCount, canonicalMap };
}

/**
 * Lightly regularized Ridge slope for MPG vs log(milesPerDay).
 * Adjusts expectation upward slightly on highway trips and avoids flagging road trips.
 */
function fitIntensityModel(cleanSamples) {
  if (cleanSamples.length < 15) {
    return { a: median(cleanSamples.map((s) => s.mpg)), b: 0 };
  }
  const xs = cleanSamples.map((s) =>
    Math.log(clamp(s.milesPerDay || 50, 10, MAX_INTENSITY_MPD)),
  );
  const ys = cleanSamples.map((s) => s.mpg);
  const mx = xs.reduce((s, x) => s + x, 0) / xs.length;
  const my = ys.reduce((s, y) => s + y, 0) / ys.length;

  let num = 0;
  let den = 0.5;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const b = clamp(num / den, 0, 5.0);
  return { a: my - b * mx, b };
}

function predictIntensityMpg(model, milesPerDay) {
  if (!model || !Number.isFinite(milesPerDay)) return model?.a ?? 0;
  return model.a + model.b * Math.log(clamp(milesPerDay, 10, MAX_INTENSITY_MPD));
}

/**
 * Robust Theil-Sen median pairwise slope (MPG per mile).
 * Immune to isolated pump click-off spikes or missed logs.
 */
function theilSenSlope(points) {
  if (points.length < 5) return 0;
  const maxPts = 80;
  const stride = points.length > maxPts ? Math.ceil(points.length / maxPts) : 1;
  const sample = stride > 1 ? points.filter((_, i) => i % stride === 0) : points;

  const slopes = [];
  for (let i = 0; i < sample.length; i++) {
    for (let j = i + 1; j < sample.length; j++) {
      const dx = sample[j].x - sample[i].x;
      if (dx > 50) {
        slopes.push((sample[j].y - sample[i].y) / dx);
      }
    }
  }
  return slopes.length > 0 ? median(slopes) : 0;
}

function inferTankCapacity(fullRecords, vehicle) {
  const explicit = Number(vehicle?.tankCapacity);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  const qty = fullRecords.map((r) => r.fuelQuantity).filter((q) => q > 0).sort((a, b) => a - b);
  if (qty.length === 0) return 15;
  const p95 = qty[Math.floor((qty.length - 1) * 0.95)];
  return Math.max(p95 * 1.15, 10);
}

function getLocalBaseline(fulls, index, flaggedIndices, globalMed, globalScale) {
  const prior = [];
  for (let k = index - 1; k >= 0 && prior.length < 12; k--) {
    if (!flaggedIndices.has(k)) prior.push(fulls[k].mpg);
  }
  if (prior.length < 5) {
    return { center: globalMed, scale: globalScale };
  }
  const center = median(prior);
  const scale = robustScale(prior, center, MIN_MAD_MPG);
  return { center, scale };
}

function computeYoYComparisons(cleanEntries) {
  const byYearMonth = new Map();
  for (const r of cleanEntries) {
    const ym = r.day.slice(0, 7);
    if (!byYearMonth.has(ym)) byYearMonth.set(ym, []);
    byYearMonth.get(ym).push(r);
  }

  const years = [...new Set(cleanEntries.map((r) => Number(r.day.slice(0, 4))))].sort(
    (a, b) => a - b,
  );
  if (years.length < 2) {
    return { yoYComparisons: [], yoYDeltaMpg: null, yoYDeltaPct: null };
  }

  const latestYear = years[years.length - 1];
  const prevYear = latestYear - 1;
  const comparisons = [];

  for (let month = 1; month <= 12; month++) {
    const mm = String(month).padStart(2, "0");
    const prevRows = byYearMonth.get(`${prevYear}-${mm}`) || [];
    const currRows = byYearMonth.get(`${latestYear}-${mm}`) || [];
    if (prevRows.length < 2 || currRows.length < 2) continue;

    const prevDist = prevRows.reduce((s, r) => s + r.distance, 0);
    const prevFuel = prevRows.reduce((s, r) => s + r.totalFuel, 0);
    const currDist = currRows.reduce((s, r) => s + r.distance, 0);
    const currFuel = currRows.reduce((s, r) => s + r.totalFuel, 0);
    if (prevFuel <= 0 || currFuel <= 0) continue;

    const prevMpg = prevDist / prevFuel;
    const currMpg = currDist / currFuel;
    comparisons.push({
      month: mm,
      prevYear,
      currYear: latestYear,
      prevMpg: Number(prevMpg.toFixed(2)),
      currMpg: Number(currMpg.toFixed(2)),
      deltaMpg: Number((currMpg - prevMpg).toFixed(2)),
      deltaPct: Number((((currMpg - prevMpg) / prevMpg) * 100).toFixed(1)),
    });
  }

  if (comparisons.length === 0) {
    return { yoYComparisons: [], yoYDeltaMpg: null, yoYDeltaPct: null };
  }

  const avgPrev = comparisons.reduce((s, c) => s + c.prevMpg, 0) / comparisons.length;
  const avgCurr = comparisons.reduce((s, c) => s + c.currMpg, 0) / comparisons.length;
  return {
    yoYComparisons: comparisons,
    yoYDeltaMpg: Number((avgCurr - avgPrev).toFixed(2)),
    yoYDeltaPct: Number((((avgCurr - avgPrev) / avgPrev) * 100).toFixed(1)),
  };
}

function estimateServiceEtaDays(serviceEntries, serviceType, intervalMiles, currentOdometer, drivingMilesPerDay) {
  if (!Array.isArray(serviceEntries) || currentOdometer === null || !Number.isFinite(drivingMilesPerDay) || drivingMilesPerDay <= 0) {
    return { remainingMiles: null, etaDays: null };
  }
  const latest = [...serviceEntries]
    .filter((s) => s.serviceType === serviceType && Number.isFinite(Number(s.odometerReading)))
    .sort((a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime())[0];

  if (!latest) return { remainingMiles: null, etaDays: null };
  const remainingMiles = Math.round(intervalMiles - (currentOdometer - Number(latest.odometerReading)));
  const etaDays = Math.round(remainingMiles / drivingMilesPerDay);
  return { remainingMiles, etaDays };
}

function computeStationBreakdown(cleanEntries) {
  const groups = new Map();
  for (const r of cleanEntries) {
    const name = r.normalizedStation || "Unknown";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(r);
  }

  return [...groups.entries()]
    .map(([name, rows]) => {
      const totalDist = rows.reduce((s, r) => s + r.distance, 0);
      const totalFuel = rows.reduce((s, r) => s + r.totalFuel, 0);
      const priced = rows.filter((r) => r.fuelPrice > 0);
      const avgMpg = totalFuel > 0 ? totalDist / totalFuel : 0;
      const avgPrice =
        priced.length > 0
          ? priced.reduce((s, r) => s + r.fuelPrice, 0) / priced.length
          : 0;
      const costPerMile = avgMpg > 0 && avgPrice > 0 ? avgPrice / avgMpg : 0;
      return {
        name,
        count: rows.length,
        avgMpg: Number(avgMpg.toFixed(2)),
        avgPrice: Number(avgPrice.toFixed(3)),
        costPerMile: Number(costPerMile.toFixed(3)),
      };
    })
    .sort((a, b) => b.count - a.count);
}

/**
 * Runs the complete offline-first ML diagnostics pipeline on a vehicle's telemetry.
 *
 * Stage A separates data-logging artifacts (missed fill-ups, paired pump click-offs,
 * impossible spikes) from mechanical signals so they never corrupt baselines or trigger
 * false degradation alarms.
 *
 * Stage B scores each clean fill-up causally against a rolling robust median/MAD baseline
 * adjusted for driving intensity (log miles/day) so highway road trips stay optimal.
 */
export function analyzeTelemetry(entries, options = {}) {
  const {
    vehicle = null,
    serviceEntries = [],
    referenceDate = new Date(),
  } = options;

  const { records, malformedCount } = buildTelemetrySequence(entries);
  const fulls = records.filter((r) => r.isFull && r.mpg > 0);

  if (fulls.length === 0) {
    return {
      entries: [],
      entryById: new Map(),
      cleanEntries: [],
      malformedCount,
      summary: {
        totalFullFills: 0,
        cleanCount: 0,
        artifactCount: 0,
        degradationCount: 0,
        watchCount: 0,
        highEfficiencyCount: 0,
        calibratingCount: 0,
        optimalCount: 0,
        medianCadenceDays: 0,
        baselineMpg: 0,
        recentMpg: 0,
        recentSpreadMpg: 0,
      },
      drift: {
        slopePer10kMiles: 0,
        trendStatus: "insufficient",
        yoYDeltaMpg: null,
        yoYDeltaPct: null,
        yoYComparisons: [],
        recentVsBaselinePct: 0,
        hasLongTermTrend: false,
      },
      forecast: null,
      stations: [],
    };
  }

  const globalMpgs = fulls.map((r) => r.mpg);
  const globalMed = median(globalMpgs);
  const globalScale = robustScale(globalMpgs, globalMed, MIN_MAD_MPG);
  const cadences = fulls.map((r) => r.daysSinceFull).filter((d) => d !== null && d >= 0);
  const medianCadenceDays = Math.max(median(cadences), 1);
  const tankCapacity = inferTankCapacity(fulls, vehicle);

  const upperPhysMpg = globalMed + Math.max(6, 4 * globalScale);
  const maxTankDist = tankCapacity * Math.max(globalMed * 1.35, upperPhysMpg);

  // ── Stage A: Logging / Pump Artifact Detection ──────────────────────────────
  const artifactMap = new Map();
  const flaggedIndices = new Set();

  // Pass 1: Physically impossible distance/gap (missed receipt)
  for (let i = 0; i < fulls.length; i++) {
    const r = fulls[i];
    if (
      (r.partialsIncluded === 0 && r.distance > maxTankDist && r.mpg > globalMed + 4) ||
      (r.daysSinceFull !== null &&
        r.daysSinceFull >= Math.max(10, medianCadenceDays * 3) &&
        r.mpg > upperPhysMpg)
    ) {
      artifactMap.set(r.id, {
        type: "missed_fillup",
        reason: `Likely missed fill-up (${Math.round(r.distance)} mi / ${r.daysSinceFull}d gap)`,
      });
      flaggedIndices.add(i);
    }
  }

  // Pass 2: Adjacent pump click-off / short-fill compensation pairs using local robust baseline
  for (let i = 0; i < fulls.length - 1; i++) {
    if (flaggedIndices.has(i) || flaggedIndices.has(i + 1)) continue;
    const a = fulls[i];
    const b = fulls[i + 1];
    const gapDays = Math.round(
      (parseLocalDate(b.day).getTime() - parseLocalDate(a.day).getTime()) / MS_PER_DAY,
    );
    if (gapDays > 7) continue;

    const { center, scale } = getLocalBaseline(fulls, i, flaggedIndices, globalMed, globalScale);
    const devA = (a.mpg - center) / scale;
    const devB = (b.mpg - center) / scale;

    if (
      devA * devB < 0 &&
      Math.max(Math.abs(devA), Math.abs(devB)) >= 2.8 &&
      Math.min(Math.abs(devA), Math.abs(devB)) >= 1.4
    ) {
      const combinedMpg = (a.distance + b.distance) / (a.totalFuel + b.totalFuel);
      const devComb = Math.abs(combinedMpg - center) / scale;
      if (devComb <= 1.8) {
        const msg = `Pump shutoff offset (paired avg ${combinedMpg.toFixed(1)} MPG)`;
        artifactMap.set(a.id, {
          type: "pump_clickoff",
          pairedWith: b.id,
          combinedMpg: Number(combinedMpg.toFixed(2)),
          reason: msg,
        });
        artifactMap.set(b.id, {
          type: "pump_clickoff",
          pairedWith: a.id,
          combinedMpg: Number(combinedMpg.toFixed(2)),
          reason: msg,
        });
        flaggedIndices.add(i);
        flaggedIndices.add(i + 1);
      }
    }
  }

  // Pass 3: Unpaired implausible high MPG spikes
  for (let i = 0; i < fulls.length; i++) {
    if (flaggedIndices.has(i)) continue;
    const r = fulls[i];
    if (r.mpg > upperPhysMpg) {
      artifactMap.set(r.id, {
        type: "data_spike",
        reason: `Implausible spike (${r.mpg.toFixed(1)} MPG vs ~${globalMed.toFixed(1)} baseline)`,
      });
      flaggedIndices.add(i);
    }
  }

  // ── Stage B: Causal Rolling Context-Aware Scoring ───────────────────────────
  const cleanHistory = [];
  const analyzed = [];
  const entryById = new Map();
  const counts = {
    artifact: 0,
    degradation: 0,
    watch: 0,
    high_efficiency: 0,
    calibrating: 0,
    optimal: 0,
  };

  for (const r of fulls) {
    const artifact = artifactMap.get(r.id) || null;
    let status = "calibrating";
    let expectedMpg = globalMed;
    let residual = 0;
    let score = 0;
    let reason = `Building baseline (${cleanHistory.length}/${MIN_CALIBRATION_SAMPLES})`;

    if (artifact) {
      status = "artifact";
      reason = artifact.reason;
      score = 0;
    } else if (cleanHistory.length >= MIN_CALIBRATION_SAMPLES) {
      const window = cleanHistory.slice(-ROLLING_WINDOW_SIZE);
      const winMpgs = window.map((x) => x.mpg);
      const baseMed = median(winMpgs);
      const baseScale = robustScale(winMpgs, baseMed, MIN_MAD_MPG);

      const intensityModel = fitIntensityModel(cleanHistory.slice(-INTENSITY_WINDOW_SIZE));
      const rawPred = predictIntensityMpg(intensityModel, r.milesPerDay);
      const recentMeanPred =
        window.reduce((s, x) => s + predictIntensityMpg(intensityModel, x.milesPerDay), 0) /
        window.length;
      expectedMpg = baseMed + (rawPred - recentMeanPred);

      residual = r.mpg - expectedMpg;
      const z = residual / baseScale;
      score = Number(Math.abs(z).toFixed(2));
      const pct = expectedMpg > 0 ? Math.abs((residual / expectedMpg) * 100) : 0;

      if (z <= -2.5) {
        status = "degradation";
        reason = `${pct.toFixed(0)}% below expected ${expectedMpg.toFixed(1)} MPG`;
      } else if (z <= -1.8) {
        status = "watch";
        reason = `${pct.toFixed(0)}% below expected ${expectedMpg.toFixed(1)} MPG`;
      } else if (z >= 2.8) {
        status = "high_efficiency";
        reason = `${pct.toFixed(0)}% above expected ${expectedMpg.toFixed(1)} MPG`;
      } else {
        status = "optimal";
        reason = `Within normal range (expected ${expectedMpg.toFixed(1)} MPG)`;
      }
    }

    counts[status] += 1;
    const enriched = {
      ...r,
      expectedMpg: Number(expectedMpg.toFixed(2)),
      residual: Number(residual.toFixed(2)),
      score,
      status,
      reason,
      artifact,
    };
    analyzed.push(enriched);
    if (enriched.id) entryById.set(enriched.id, enriched);
    if (!artifact) cleanHistory.push(r);
  }

  // ── Stage C: Drift & Year-over-Year Degradation ─────────────────────────────
  const baselineSlice = cleanHistory.slice(0, Math.min(20, cleanHistory.length));
  const recentSlice = cleanHistory.slice(-Math.min(8, cleanHistory.length));
  const baselineMpg = baselineSlice.length > 0 ? median(baselineSlice.map((r) => r.mpg)) : 0;
  const recentMpg = recentSlice.length > 0 ? median(recentSlice.map((r) => r.mpg)) : 0;
  const recentSpreadMpg =
    recentSlice.length > 0 ? robustScale(recentSlice.map((r) => r.mpg), recentMpg, 0.5) : 0;
  const recentVsBaselinePct =
    baselineMpg > 0 ? Number((((recentMpg - baselineMpg) / baselineMpg) * 100).toFixed(1)) : 0;

  const odoSpan =
    cleanHistory.length >= 2
      ? cleanHistory[cleanHistory.length - 1].odometer - cleanHistory[0].odometer
      : 0;
  const slopePer10kMiles = Number(
    (theilSenSlope(cleanHistory.map((r) => ({ x: r.odometer, y: r.mpg }))) * 10_000).toFixed(2),
  );
  const { yoYComparisons, yoYDeltaMpg, yoYDeltaPct } = computeYoYComparisons(cleanHistory);
  const hasLongTermTrend = cleanHistory.length >= 12 && odoSpan >= 2000;

  let trendStatus = "insufficient";
  if (hasLongTermTrend) {
    if ((yoYDeltaPct !== null && yoYDeltaPct <= -5) || slopePer10kMiles <= -0.8) {
      trendStatus = "declining";
    } else if ((yoYDeltaPct !== null && yoYDeltaPct >= 5) || slopePer10kMiles >= 0.8) {
      trendStatus = "improving";
    } else {
      trendStatus = "stable";
    }
  }

  // ── Stage D: Offline Forecasting ────────────────────────────────────────────
  let forecast = null;
  if (cleanHistory.length >= 3) {
    const latest = fulls[fulls.length - 1];
    const paceWindow = fulls.slice(-Math.min(14, fulls.length));
    const paceDist =
      paceWindow.length >= 2
        ? paceWindow[paceWindow.length - 1].odometer - paceWindow[0].odometer
        : paceWindow.reduce((s, r) => s + r.distance, 0);
    const paceDays =
      paceWindow.length >= 2
        ? Math.max(
            1,
            Math.round(
              (parseLocalDate(paceWindow[paceWindow.length - 1].day).getTime() -
                parseLocalDate(paceWindow[0].day).getTime()) /
                MS_PER_DAY,
            ),
          )
        : Math.max(1, paceWindow.reduce((s, r) => s + (r.daysSinceFull || 1), 0));

    const drivingMilesPerDay = Number((paceDist / paceDays).toFixed(1));
    const recentCadence = Math.max(
      1,
      Math.round(median(paceWindow.map((r) => r.daysSinceFull).filter((d) => d !== null && d >= 1))),
    );
    const nextFillDateObj = parseLocalDate(latest.day);
    nextFillDateObj.setDate(nextFillDateObj.getDate() + recentCadence);

    const ref = new Date(referenceDate);
    ref.setHours(0, 0, 0, 0);
    const nextFillInDays = Math.round((nextFillDateObj.getTime() - ref.getTime()) / MS_PER_DAY);

    const expectedGallons = Number(
      median(cleanHistory.slice(-10).map((r) => r.fuelQuantity)).toFixed(2),
    );
    const recentPrices = fulls
      .slice(-6)
      .map((r) => r.fuelPrice)
      .filter((p) => p > 0);
    const expectedPricePerGal = recentPrices.length > 0 ? Number(median(recentPrices).toFixed(3)) : 0;
    const expectedFillCost = Number((expectedGallons * expectedPricePerGal).toFixed(2));

    const projectedMonthlyFuelSpend =
      recentMpg > 0 && expectedPricePerGal > 0
        ? Number(((drivingMilesPerDay * DAYS_PER_MONTH) / recentMpg * expectedPricePerGal).toFixed(2))
        : 0;

    const oilInterval = vehicle?.oilIntervalMiles || DEFAULT_OIL_INTERVAL_MILES;
    const tireInterval = vehicle?.tireRotationIntervalMiles || DEFAULT_TIRE_ROTATION_INTERVAL_MILES;
    const oilEta = estimateServiceEtaDays(
      serviceEntries,
      "Oil Change",
      oilInterval,
      latest.odometer,
      drivingMilesPerDay,
    );
    const tireEta = estimateServiceEtaDays(
      serviceEntries,
      "Tire Rotation",
      tireInterval,
      latest.odometer,
      drivingMilesPerDay,
    );

    forecast = {
      drivingMilesPerDay,
      recentCadenceDays: recentCadence,
      nextFillDate: toIsoDate(nextFillDateObj),
      nextFillInDays,
      expectedGallons,
      expectedPricePerGal,
      expectedFillCost,
      projectedMonthlyFuelSpend,
      oilServiceRemainingMiles: oilEta.remainingMiles,
      oilServiceEtaDays: oilEta.etaDays,
      tireServiceRemainingMiles: tireEta.remainingMiles,
      tireServiceEtaDays: tireEta.etaDays,
    };
  }

  return {
    entries: analyzed,
    entryById,
    cleanEntries: cleanHistory,
    malformedCount,
    summary: {
      totalFullFills: fulls.length,
      cleanCount: cleanHistory.length,
      artifactCount: counts.artifact,
      degradationCount: counts.degradation,
      watchCount: counts.watch,
      highEfficiencyCount: counts.high_efficiency,
      calibratingCount: counts.calibrating,
      optimalCount: counts.optimal,
      medianCadenceDays,
      baselineMpg: Number(baselineMpg.toFixed(2)),
      recentMpg: Number(recentMpg.toFixed(2)),
      recentSpreadMpg: Number(recentSpreadMpg.toFixed(2)),
    },
    drift: {
      slopePer10kMiles,
      trendStatus,
      yoYDeltaMpg,
      yoYDeltaPct,
      yoYComparisons,
      recentVsBaselinePct,
      hasLongTermTrend,
    },
    forecast,
    stations: computeStationBreakdown(cleanHistory),
  };
}

/**
 * Scores a single newly logged (or edited) fuel entry immediately offline.
 * Never depends on network or Cloud Functions.
 */
export function scoreSingleFillUp(candidateEntry, existingEntries = [], options = {}) {
  if (!candidateEntry || !candidateEntry.isFull) {
    return {
      status: "partial",
      score: 0,
      mpg: 0,
      expectedMpg: 0,
      reason: "Partial fill queued for next full tank",
    };
  }

  const candidateId = candidateEntry.id || "__candidate__";
  const merged = existingEntries.some((e) => e.id && e.id === candidateEntry.id)
    ? existingEntries.map((e) => (e.id === candidateEntry.id ? { ...candidateEntry, id: candidateId } : e))
    : [...existingEntries, { ...candidateEntry, id: candidateId }];

  const result = analyzeTelemetry(merged, options);
  const scored = result.entryById.get(candidateId);
  if (!scored) {
    return {
      status: "calibrating",
      score: 0,
      mpg: 0,
      expectedMpg: result.summary.recentMpg || 0,
      reason: "Need a prior full fill-up to compute efficiency",
    };
  }

  return {
    status: scored.status,
    score: scored.score,
    mpg: scored.mpg,
    expectedMpg: scored.expectedMpg,
    reason: scored.reason,
  };
}
