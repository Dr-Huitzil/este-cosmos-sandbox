import { memo, useMemo, useState, useEffect } from "react";
import { PlusCircle, Loader2 } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import {
  Line,
  LineChart as ReChartsLineChart,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ReChartsTooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
} from "recharts";
import { DATE_RANGES } from "@/util/constants";
import { calculateAverageMPG, formatCurrency, parseLocalDate } from "@/util/fuel-utils";
import {
  convertCostPerDistance,
  convertEfficiency,
  convertPricePerVolume,
  distanceUnitLabel,
  efficiencyUnitLabel,
  formatDistance,
  formatEfficiency,
  volumeUnitLabel,
} from "@/util/units";
import { NumberOdometer } from "@/ui/numberOdometer";
import { useAnalytics } from "@/contexts/useAnalytics";
import { useFleet } from "@/contexts/useFleet";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFirestore, useUser } from "@/firebase";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import styles from "./analyticsView.module.css";

const AXIS_TICK = { fontWeight: "bold", fontSize: 10, fill: "hsl(var(--foreground))" };
const LINE_DOT = { r: 5, fill: "hsl(var(--foreground))" };
const CHART_MARGIN = { top: 0, right: 10, left: -24, bottom: 0 };
const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--popover))",
  color: "hsl(var(--popover-foreground))",
  border: "var(--border-lg)",
  borderRadius: "var(--radius)",
  boxShadow: "var(--shadow-xl)",
};
const TOOLTIP_STYLE_PIE = { ...TOOLTIP_STYLE, boxShadow: "var(--shadow-lg)" };
const TOOLTIP_LABEL_STYLE = { fontWeight: 900, color: "hsl(var(--primary-text))" };
const LEGEND_STYLE = {
  fontWeight: 900,
  fontSize: "var(--text-2xs)",
  textTransform: "uppercase",
  color: "hsl(var(--foreground))",
};
const PIE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--secondary))",
  "hsl(var(--third))",
  "hsl(var(--foreground))",
];

const FLEET_CACHE_TTL_MS = 2 * 60 * 1000;
const fleetSnapshotCache = new Map();

function getFleetCacheKey(userId, vehicles) {
  const fingerprint = vehicles
    .map((v) => `${v.id}:${v.latestOdometer ?? ""}:${v.averageMpg ?? ""}`)
    .sort()
    .join("|");
  return `${userId}:${fingerprint}`;
}

function filterEntriesByRange(entries, dateKey, range) {
  if (range === "all") return entries;
  const days = parseInt(range, 10);
  if (!Number.isFinite(days)) return entries;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  cutoff.setHours(0, 0, 0, 0);
  return entries.filter((e) => parseLocalDate(e[dateKey]) >= cutoff);
}

/**
 * Analytics (Systems) view — efficiency, fuel price trend, maintenance breakdown, TCO, reimbursements,
 * and Fleet-Wide Comparison across all vehicles.
 */
export const AnalyticsView = memo(function AnalyticsView() {
  const { openModal } = useModal();
  const { unitSystem } = useTheme();
  const {
    selectedVehicle,
    vehicles,
    fuelEntries,
    serviceEntries,
    reclaimEntries,
  } = useFleet();
  const { user } = useUser();
  const firestore = useFirestore();
  const {
    analyticsRange,
    handleChangeRange,
    fuelEfficiencyData,
    priceTrendData,
    maintenanceSpendData,
    reimbursementStats,
    mlDiagnostics,
  } = useAnalytics();

  const [scope, setScope] = useState("vehicle"); // "vehicle" | "fleet"
  const [excludeArtifacts, setExcludeArtifacts] = useState(true);
  const [fleetSnapshot, setFleetSnapshot] = useState(null); // array of { vehicle, fuel, service, reclaim }
  const [loadingFleet, setLoadingFleet] = useState(false);

  const userId = user?.uid;

  useEffect(() => {
    if (scope !== "fleet" || !userId || !firestore || vehicles.length === 0) return undefined;
    const cacheKey = getFleetCacheKey(userId, vehicles);
    const cached = fleetSnapshotCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < FLEET_CACHE_TTL_MS) {
      setFleetSnapshot(cached.data);
      setLoadingFleet(false);
      return undefined;
    }

    let cancelled = false;
    const loadFleet = async () => {
      setLoadingFleet(true);
      try {
        const results = await Promise.all(
          vehicles.map(async (v) => {
            if (selectedVehicle && v.id === selectedVehicle.id) {
              return {
                vehicle: v,
                fuel: fuelEntries,
                service: serviceEntries,
                reclaim: reclaimEntries,
              };
            }
            const [fuelSnap, serviceSnap, reclaimSnap] = await Promise.all([
              getDocs(collection(firestore, "userProfiles", userId, "vehicles", v.id, "fuelEntries")),
              getDocs(collection(firestore, "userProfiles", userId, "vehicles", v.id, "serviceEntries")),
              getDocs(collection(firestore, "userProfiles", userId, "vehicles", v.id, "reclaimEntries")),
            ]);
            return {
              vehicle: v,
              fuel: fuelSnap.docs.map((d) => d.data()),
              service: serviceSnap.docs.map((d) => d.data()),
              reclaim: reclaimSnap.docs.map((d) => d.data()),
            };
          }),
        );
        fleetSnapshotCache.set(cacheKey, { ts: Date.now(), data: results });
        if (!cancelled) setFleetSnapshot(results);
      } catch (err) {
        console.error("[Fleet Comparison]", err);
        if (!cancelled) setFleetSnapshot([]);
      } finally {
        if (!cancelled) setLoadingFleet(false);
      }
    };
    loadFleet();
    return () => {
      cancelled = true;
    };
  }, [scope, userId, firestore, vehicles, selectedVehicle, fuelEntries, serviceEntries, reclaimEntries]);

  const effUnit = efficiencyUnitLabel(unitSystem);
  const distUnit = distanceUnitLabel(unitSystem);
  const volUnit = volumeUnitLabel(unitSystem);

  const artifactCountInRange = useMemo(
    () => fuelEfficiencyData.filter((d) => d.isArtifact).length,
    [fuelEfficiencyData],
  );

  const chartEfficiencyData = useMemo(
    () =>
      fuelEfficiencyData
        .filter((d) => (!excludeArtifacts || !d.isArtifact))
        .map((d) => ({
          date: d.date,
          efficiency: convertEfficiency(d.mpg, unitSystem),
          reason: d.reason,
        })),
    [fuelEfficiencyData, excludeArtifacts, unitSystem],
  );

  const flaggedMlEntries = useMemo(() => {
    if (!mlDiagnostics?.entries) return [];
    return [...mlDiagnostics.entries]
      .filter(
        (e) =>
          e.status === "degradation" ||
          e.status === "watch" ||
          e.status === "artifact" ||
          e.status === "high_efficiency",
      )
      .reverse()
      .slice(0, 6);
  }, [mlDiagnostics]);

  const chartPriceData = useMemo(
    () =>
      priceTrendData.map((d) => ({
        date: d.date,
        price: convertPricePerVolume(d.pricePerGallon, unitSystem),
      })),
    [priceTrendData, unitSystem],
  );

  const fleetComparisonRows = useMemo(() => {
    if (!fleetSnapshot) return [];
    return fleetSnapshot.map(({ vehicle, fuel, service, reclaim }) => {
      const f = filterEntriesByRange(fuel, "day", analyticsRange);
      const s = filterEntriesByRange(service, "date", analyticsRange);
      const r = filterEntriesByRange(reclaim, "day", analyticsRange);

      const fuelSpend = f.reduce((sum, e) => sum + (e.totalPrice || 0), 0);
      const serviceSpend = s.reduce((sum, e) => sum + (e.totalCost || 0), 0);
      const berryDeposits = r.reduce((sum, e) => sum + (e.amount || 0), 0);
      const serviceReimbursed = s.reduce(
        (sum, e) => sum + (e.reimbursable ? e.reimbursementAmount || 0 : 0),
        0,
      );
      const reclaimed = berryDeposits + serviceReimbursed;
      const net = fuelSpend + serviceSpend - reclaimed;
      const avgMpg = Number(calculateAverageMPG(f)) || 0;
      const odometers = [...f.map((e) => e.odometer), ...s.map((e) => e.odometerReading)].filter(
        (v) => typeof v === "number" && Number.isFinite(v) && v >= 0,
      );
      const distance = odometers.length >= 2 ? Math.max(...odometers) - Math.min(...odometers) : 0;
      const costPerDist = distance > 0 ? convertCostPerDistance(net / distance, unitSystem) : 0;

      return {
        id: vehicle.id,
        name: vehicle.name || `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
        avgMpg,
        efficiency: convertEfficiency(avgMpg, unitSystem),
        fuelSpend,
        serviceSpend,
        reclaimed,
        net,
        distance,
        costPerDist,
      };
    });
  }, [fleetSnapshot, analyticsRange, unitSystem]);

  const costPerDistance = convertCostPerDistance(reimbursementStats.costPerMile, unitSystem);

  return (
    <div className={sharedStyles.viewPad}>
      <div className={styles.analyticsTopRow}>
        <h2 className={sharedStyles.viewTitle}>
          SYSTEM<span className={sharedStyles.viewTitleSecondary}>STATS</span>
        </h2>
        <div className={styles.analyticsControls}>
          {vehicles.length > 0 && (
            <div className={styles.scopeToggle} role="group" aria-label="Analytics scope">
              <button
                type="button"
                className={`${styles.scopeBtn} ${scope === "vehicle" ? styles.scopeBtnActive : ""}`}
                onClick={() => setScope("vehicle")}
              >
                SELECTED
              </button>
              <button
                type="button"
                className={`${styles.scopeBtn} ${scope === "fleet" ? styles.scopeBtnActive : ""}`}
                onClick={() => setScope("fleet")}
              >
                ALL VEHICLES
              </button>
            </div>
          )}
          <select
            className={styles.rangeSelect}
            value={analyticsRange}
            onChange={handleChangeRange}
            aria-label="Analytics date range"
          >
            {DATE_RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!selectedVehicle ? (
        <div className={`${sharedStyles.retroCard} ${styles.emptyAnalytics}`}>
          <p className={styles.emptyAnalyticsText}>
            Add a vehicle to unlock efficiency trends, fleet comparison, TCO, and reimbursement stats.
          </p>
          <button
            type="button"
            className={sharedStyles.retroBtn}
            onClick={() => openModal("vehicle")}
          >
            <PlusCircle size={18} /> ADD VEHICLE
          </button>
        </div>
      ) : scope === "fleet" ? (
        <div className={styles.analyticsGrid}>
          {loadingFleet ? (
            <div className={`${sharedStyles.retroCard} ${styles.emptyAnalytics}`}>
              <Loader2 className={styles.loadingSpinner} />
              <p className={styles.emptyAnalyticsText}>Comparing fleet telemetry...</p>
            </div>
          ) : (
            <>
              <div className={`${sharedStyles.retroCard} ${styles.chartCard}`}>
                <h3 className={styles.chartTitle}>FLEET NET TCO &amp; REIMBURSEMENTS</h3>
                <div className={styles.chartArea}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={fleetComparisonRows} margin={CHART_MARGIN}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--foreground))"
                        opacity={0.15}
                      />
                      <XAxis dataKey="name" tick={AXIS_TICK} />
                      <YAxis tick={AXIS_TICK} />
                      <ReChartsTooltip
                        contentStyle={TOOLTIP_STYLE}
                        labelStyle={TOOLTIP_LABEL_STYLE}
                        formatter={(val) => formatCurrency(val)}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={LEGEND_STYLE} />
                      <Bar dataKey="net" name="NET TCO ($)" fill="hsl(var(--primary))" />
                      <Bar dataKey="reclaimed" name="REIMBURSEMENTS ($)" fill="hsl(var(--third))" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className={`${sharedStyles.retroCard} ${styles.compareCard}`}>
                <h3 className={styles.chartTitle}>SIDE-BY-SIDE COMPARISON</h3>
                <div className={styles.compareWrap}>
                  <table className={styles.compareTable}>
                    <thead>
                      <tr>
                        <th>VEHICLE</th>
                        <th className={styles.right}>AVG ({effUnit.toUpperCase()})</th>
                        <th className={styles.right}>FUEL</th>
                        <th className={styles.right}>SERVICE</th>
                        <th className={styles.right}>REIMBURSED</th>
                        <th className={styles.right}>NET TCO</th>
                        <th className={styles.right}>COST / {distUnit.toUpperCase()}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fleetComparisonRows.map((row) => (
                        <tr key={row.id}>
                          <td className={styles.vehicleCell}>{row.name}</td>
                          <td className={styles.right}>
                            {row.avgMpg > 0
                              ? formatEfficiency(row.avgMpg, unitSystem, { decimals: 1 })
                              : "—"}
                          </td>
                          <td className={styles.right}>{formatCurrency(row.fuelSpend)}</td>
                          <td className={styles.right}>{formatCurrency(row.serviceSpend)}</td>
                          <td className={styles.right}>+{formatCurrency(row.reclaimed)}</td>
                          <td className={`${styles.right} ${styles.boldCell}`}>
                            {formatCurrency(row.net)}
                          </td>
                          <td className={styles.right}>
                            {row.distance > 0 ? formatCurrency(row.costPerDist) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className={styles.analyticsGrid}>
          {/* TCO KPI Strip */}
          <div className={styles.kpiStrip}>
            <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
              <span className={styles.kpiLabel}>GROSS COST</span>
              <span className={styles.kpiValue}>
                <NumberOdometer value={formatCurrency(reimbursementStats.grossTotal)} />
              </span>
            </div>
            <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
              <span className={styles.kpiLabel}>REIMBURSED</span>
              <span className={`${styles.kpiValue} ${styles.kpiAccent}`}>
                <NumberOdometer value={`+${formatCurrency(reimbursementStats.reimbursed)}`} />
              </span>
            </div>
            <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
              <span className={styles.kpiLabel}>NET TCO</span>
              <span className={styles.kpiValue}>
                <NumberOdometer value={formatCurrency(reimbursementStats.net)} />
              </span>
            </div>
            <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
              <span className={styles.kpiLabel}>COST / {distUnit.toUpperCase()}</span>
              <span className={styles.kpiValue}>
                {reimbursementStats.distanceDriven > 0 ? (
                  <NumberOdometer value={formatCurrency(costPerDistance)} />
                ) : (
                  "—"
                )}
              </span>
            </div>
          </div>

          <div className={styles.chartRow}>
            <div className={`${sharedStyles.retroCard} ${styles.chartCard}`}>
              <div className={styles.chartHeaderRow}>
                <h3 className={`${styles.chartTitle} ${styles.chartTitleFlush}`}>
                  EFFICIENCY ({effUnit.toUpperCase()})
                </h3>
                {artifactCountInRange > 0 && (
                  <button
                    type="button"
                    className={`${styles.artifactToggle} ${excludeArtifacts ? styles.artifactToggleActive : ""}`}
                    onClick={() => setExcludeArtifacts((prev) => !prev)}
                  >
                    {excludeArtifacts
                      ? `ARTIFACTS HIDDEN (${artifactCountInRange})`
                      : `SHOWING ARTIFACTS (${artifactCountInRange})`}
                  </button>
                )}
              </div>
              <div className={styles.chartArea}>
                {chartEfficiencyData.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ReChartsLineChart data={chartEfficiencyData} margin={CHART_MARGIN}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--foreground))"
                        opacity={0.15}
                      />
                      <XAxis dataKey="date" tick={AXIS_TICK} />
                      <YAxis tick={AXIS_TICK} />
                      <ReChartsTooltip
                        contentStyle={TOOLTIP_STYLE}
                        labelStyle={TOOLTIP_LABEL_STYLE}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={LEGEND_STYLE} />
                      <Line
                        type="stepAfter"
                        dataKey="efficiency"
                        name={`EFFICIENCY (${effUnit.toUpperCase()})`}
                        stroke="hsl(var(--primary))"
                        strokeWidth={4}
                        dot={chartEfficiencyData.length <= 40 ? LINE_DOT : false}
                        isAnimationActive={chartEfficiencyData.length <= 60}
                      />
                    </ReChartsLineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className={styles.chartEmpty}>
                    <p>Need at least 2 full fill-ups</p>
                  </div>
                )}
              </div>
            </div>

            <div className={`${sharedStyles.retroCard} ${styles.chartCard}`}>
              <h3 className={styles.chartTitle}>FUEL PRICE ($/{volUnit.toUpperCase()})</h3>
              <div className={styles.chartArea}>
                {chartPriceData.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ReChartsLineChart data={chartPriceData} margin={CHART_MARGIN}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--foreground))"
                        opacity={0.15}
                      />
                      <XAxis dataKey="date" tick={AXIS_TICK} />
                      <YAxis tick={AXIS_TICK} />
                      <ReChartsTooltip
                        contentStyle={TOOLTIP_STYLE}
                        labelStyle={TOOLTIP_LABEL_STYLE}
                        formatter={(val) => [`$${Number(val).toFixed(3)}/${volUnit}`, "PRICE"]}
                      />
                      <Legend verticalAlign="top" height={36} wrapperStyle={LEGEND_STYLE} />
                      <Line
                        type="monotone"
                        dataKey="price"
                        name={`PRICE ($/${volUnit.toUpperCase()})`}
                        stroke="hsl(var(--secondary))"
                        strokeWidth={4}
                        dot={chartPriceData.length <= 40 ? LINE_DOT : false}
                        isAnimationActive={chartPriceData.length <= 60}
                      />
                    </ReChartsLineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className={styles.chartEmpty}>
                    <p>Need at least 2 priced fuel logs</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={styles.analyticsBottomRow}>
            <div className={`${sharedStyles.retroCard} ${styles.pieCard}`}>
              <h3 className={styles.chartTitle}>MAINTENANCE SPEND</h3>
              <div className={styles.pieArea}>
                {maintenanceSpendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={maintenanceSpendData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={90}
                        dataKey="value"
                        stroke="hsl(var(--foreground))"
                        strokeWidth={3}
                      >
                        {maintenanceSpendData.map((entry, i) => (
                          <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <ReChartsTooltip
                        contentStyle={TOOLTIP_STYLE_PIE}
                        formatter={(val) => formatCurrency(val)}
                      />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={LEGEND_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className={styles.chartEmpty}>
                    <p>No maintenance spend recorded</p>
                  </div>
                )}
              </div>
            </div>

            <div className={`${sharedStyles.retroCard} ${styles.bountyCard}`}>
              <h3 className={`${styles.chartTitle} ${styles.bountyTitle}`}>REIMBURSEMENTS</h3>
              <div className={styles.bountyRows}>
                <div className={styles.bountyRow}>
                  <span className={styles.bountyLabel}>FUEL SPEND</span>
                  <span className={styles.bountyAmount}>
                    <NumberOdometer value={formatCurrency(reimbursementStats.fuelTotal)} />
                  </span>
                </div>
                <div className={styles.bountyRow}>
                  <span className={styles.bountyLabel}>SERVICE SPEND</span>
                  <span className={styles.bountyAmount}>
                    <NumberOdometer value={formatCurrency(reimbursementStats.serviceTotal)} />
                  </span>
                </div>
                <div className={styles.bountyRow}>
                  <span className={styles.bountyLabel}>REIMBURSEMENT DEPOSITS</span>
                  <span className={`${styles.bountyAmount} ${styles.bountyReclaim}`}>
                    <NumberOdometer value={`+${formatCurrency(reimbursementStats.berryReclaim)}`} />
                  </span>
                </div>
                <div className={styles.bountyRow}>
                  <span className={styles.bountyLabel}>SERVICE REIMBURSED</span>
                  <span className={`${styles.bountyAmount} ${styles.bountyReclaim}`}>
                    <NumberOdometer
                      value={`+${formatCurrency(reimbursementStats.serviceReimbursed)}`}
                    />
                  </span>
                </div>
                <div className={`${styles.bountyRow} ${styles.bountyNetRow}`}>
                  <div>
                    <div className={styles.bountyNetLabel}>NET TOTAL COST</div>
                    {reimbursementStats.distanceDriven > 0 && (
                      <div className={styles.bountySub}>
                        {formatDistance(reimbursementStats.distanceDriven, unitSystem)} {distUnit}{" "}
                        tracked
                      </div>
                    )}
                  </div>
                  <span className={styles.bountyNet}>
                    <NumberOdometer value={formatCurrency(reimbursementStats.net)} />
                  </span>
                </div>
              </div>
            </div>
          </div>
          {/* Offline ML Diagnostics & Forecast */}
          {mlDiagnostics && mlDiagnostics.summary.totalFullFills > 0 && (
            <>
              {mlDiagnostics.forecast && (
                <div className={styles.kpiStrip}>
                  <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
                    <span className={styles.kpiLabel}>NEXT FILL-UP (EST.)</span>
                    <span className={styles.kpiValue}>
                      {mlDiagnostics.forecast.nextFillInDays <= 0
                        ? "DUE NOW"
                        : `${mlDiagnostics.forecast.nextFillInDays}D`}
                    </span>
                    <span className={styles.kpiSub}>
                      {mlDiagnostics.forecast.nextFillDate}
                      {mlDiagnostics.forecast.expectedFillCost > 0
                        ? ` · ~${formatCurrency(mlDiagnostics.forecast.expectedFillCost)}`
                        : ""}
                    </span>
                  </div>
                  <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
                    <span className={styles.kpiLabel}>EST. MONTHLY FUEL</span>
                    <span className={styles.kpiValue}>
                      {mlDiagnostics.forecast.projectedMonthlyFuelSpend > 0
                        ? formatCurrency(mlDiagnostics.forecast.projectedMonthlyFuelSpend)
                        : "—"}
                    </span>
                    <span className={styles.kpiSub}>
                      {mlDiagnostics.summary.recentMpg > 0
                        ? `Recent ${formatEfficiency(mlDiagnostics.summary.recentMpg, unitSystem)}`
                        : "Calibrating"}
                    </span>
                  </div>
                  <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
                    <span className={styles.kpiLabel}>DRIVING PACE</span>
                    <span className={styles.kpiValue}>
                      {formatDistance(mlDiagnostics.forecast.drivingMilesPerDay, unitSystem)}{" "}
                      {distUnit}/D
                    </span>
                    <span className={styles.kpiSub}>
                      Fill every ~{mlDiagnostics.forecast.recentCadenceDays}d
                    </span>
                  </div>
                  <div className={`${sharedStyles.retroCard} ${styles.kpiCard}`}>
                    <span className={styles.kpiLabel}>OIL CHANGE ETA</span>
                    <span
                      className={`${styles.kpiValue} ${
                        mlDiagnostics.forecast.oilServiceEtaDays !== null &&
                        mlDiagnostics.forecast.oilServiceEtaDays <= 0
                          ? styles.kpiDanger
                          : ""
                      }`}
                    >
                      {mlDiagnostics.forecast.oilServiceEtaDays === null
                        ? "—"
                        : mlDiagnostics.forecast.oilServiceEtaDays <= 0
                          ? "OVERDUE"
                          : `${mlDiagnostics.forecast.oilServiceEtaDays}D`}
                    </span>
                    <span className={styles.kpiSub}>
                      {mlDiagnostics.forecast.oilServiceRemainingMiles === null
                        ? "Log oil change"
                        : `${formatDistance(Math.abs(mlDiagnostics.forecast.oilServiceRemainingMiles), unitSystem)} ${distUnit} ${mlDiagnostics.forecast.oilServiceRemainingMiles <= 0 ? "over" : "left"}`}
                    </span>
                  </div>
                </div>
              )}

              <div className={styles.analyticsBottomRow}>
                <div className={`${sharedStyles.retroCard} ${styles.chartCard}`}>
                  <div className={styles.chartHeaderRow}>
                    <h3 className={`${styles.chartTitle} ${styles.chartTitleFlush}`}>
                      ML DIAGNOSTICS
                    </h3>
                    <span
                      className={`${styles.trendPill} ${
                        mlDiagnostics.drift.trendStatus === "declining"
                          ? styles.trendDeclining
                          : mlDiagnostics.drift.trendStatus === "improving"
                            ? styles.trendImproving
                            : styles.trendStable
                      }`}
                    >
                      {mlDiagnostics.drift.trendStatus.toUpperCase()}
                    </span>
                  </div>
                  <div className={styles.mlStatGrid}>
                    <div className={styles.mlStat}>
                      <span className={styles.mlStatLabel}>CLEAN TANKS</span>
                      <span className={styles.mlStatVal}>
                        {mlDiagnostics.summary.cleanCount} / {mlDiagnostics.summary.totalFullFills}
                      </span>
                    </div>
                    <div className={styles.mlStat}>
                      <span className={styles.mlStatLabel}>FILTERED ARTIFACTS</span>
                      <span className={styles.mlStatVal}>
                        {mlDiagnostics.summary.artifactCount}
                      </span>
                    </div>
                    <div className={styles.mlStat}>
                      <span className={styles.mlStatLabel}>DRIFT / 10K MI</span>
                      <span className={styles.mlStatVal}>
                        {mlDiagnostics.drift.hasLongTermTrend
                          ? `${mlDiagnostics.drift.slopePer10kMiles > 0 ? "+" : ""}${mlDiagnostics.drift.slopePer10kMiles} MPG`
                          : "—"}
                      </span>
                    </div>
                    <div className={styles.mlStat}>
                      <span className={styles.mlStatLabel}>YOY DELTA</span>
                      <span className={styles.mlStatVal}>
                        {mlDiagnostics.drift.yoYDeltaPct !== null
                          ? `${mlDiagnostics.drift.yoYDeltaPct > 0 ? "+" : ""}${mlDiagnostics.drift.yoYDeltaPct}%`
                          : "Need 12m"}
                      </span>
                    </div>
                  </div>
                  {flaggedMlEntries.length > 0 ? (
                    <ul className={styles.mlEventList}>
                      {flaggedMlEntries.map((ev) => (
                        <li key={ev.id} className={styles.mlEventRow}>
                          <div className={styles.mlEventMeta}>
                            <span className={styles.mlEventDate}>{ev.day}</span>
                            <span className={styles.mlEventReason}>{ev.reason}</span>
                          </div>
                          <span className={styles.mlEventTag}>
                            {ev.status === "degradation"
                              ? "DROP"
                              : ev.status === "watch"
                                ? "WATCH"
                                : ev.status === "high_efficiency"
                                  ? "PEAK"
                                  : "CHECK"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={styles.mlEmptyText}>
                      No anomalies or pump shutoff artifacts detected.
                    </p>
                  )}
                </div>

                <div className={`${sharedStyles.retroCard} ${styles.chartCard}`}>
                  <h3 className={styles.chartTitle}>STATION EFFICIENCY</h3>
                  {mlDiagnostics.stations.length > 0 ? (
                    <div className={styles.compareWrap}>
                      <table className={styles.compareTable}>
                        <thead>
                          <tr>
                            <th>STATION</th>
                            <th className={styles.right}>FILLS</th>
                            <th className={styles.right}>AVG ({effUnit.toUpperCase()})</th>
                            <th className={styles.right}>PRICE/{volUnit.toUpperCase()}</th>
                            <th className={styles.right}>COST/{distUnit.toUpperCase()}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mlDiagnostics.stations.slice(0, 6).map((st) => (
                            <tr key={st.name}>
                              <td className={styles.vehicleCell}>{st.name}</td>
                              <td className={styles.right}>{st.count}</td>
                              <td className={styles.right}>
                                {formatEfficiency(st.avgMpg, unitSystem, { decimals: 1 })}
                              </td>
                              <td className={styles.right}>
                                {st.avgPrice > 0
                                  ? `$${convertPricePerVolume(st.avgPrice, unitSystem).toFixed(2)}`
                                  : "—"}
                              </td>
                              <td className={styles.right}>
                                {st.costPerMile > 0
                                  ? formatCurrency(convertCostPerDistance(st.costPerMile, unitSystem))
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className={styles.chartEmpty}>
                      <p>No clean station records yet</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});

export default AnalyticsView;
