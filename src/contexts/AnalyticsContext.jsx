import { useState, useMemo, useCallback } from "react";
import { useFleet } from "./useFleet";
import { calculateHealth, calculateMPG, parseLocalDate } from "@/util/fuel-utils";
import { analyzeTelemetry } from "@/util/telemetry-ml";
import {
  DEFAULT_LOW_TIRE_PSI,
  DEFAULT_OIL_INTERVAL_MILES,
  DEFAULT_TIRE_ROTATION_INTERVAL_MILES,
} from "@/util/constants";
import { AnalyticsContext } from "./useAnalytics";

const shortDateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
});

function filterByRange(entries, dateKey, range) {
  if (range === "all") return entries;
  const days = parseInt(range, 10);
  if (!Number.isFinite(days)) return entries;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  cutoff.setHours(0, 0, 0, 0);
  return entries.filter((e) => parseLocalDate(e[dateKey]) >= cutoff);
}

export function AnalyticsProvider({ children }) {
  const {
    selectedVehicle,
    fuelEntries,
    serviceEntries,
    reclaimEntries,
    sortedFuelEntries,
    sortedServiceEntries,
    sortedTireEntries,
  } = useFleet();

  const [analyticsRange, setAnalyticsRange] = useState("30");
  const handleChangeRange = useCallback((e) => setAnalyticsRange(e.target.value), []);

  const oilIntervalMiles = selectedVehicle?.oilIntervalMiles || DEFAULT_OIL_INTERVAL_MILES;
  const tireRotationIntervalMiles =
    selectedVehicle?.tireRotationIntervalMiles || DEFAULT_TIRE_ROTATION_INTERVAL_MILES;
  const lowTirePsi = selectedVehicle?.targetPsi || DEFAULT_LOW_TIRE_PSI;

  const oilHealth = useMemo(
    () => calculateHealth(sortedServiceEntries, "Oil Change", oilIntervalMiles, sortedFuelEntries),
    [sortedServiceEntries, oilIntervalMiles, sortedFuelEntries],
  );

  const tireHealth = useMemo(
    () =>
      calculateHealth(
        sortedServiceEntries,
        "Tire Rotation",
        tireRotationIntervalMiles,
        sortedFuelEntries,
      ),
    [sortedServiceEntries, tireRotationIntervalMiles, sortedFuelEntries],
  );

  const currentOdometer = sortedFuelEntries[0]?.odometer ?? null;

  const oilRemainingMiles = useMemo(() => {
    const last = sortedServiceEntries.find((s) => s.serviceType === "Oil Change");
    if (!last || currentOdometer === null) return null;
    return Math.round(oilIntervalMiles - (currentOdometer - last.odometerReading));
  }, [sortedServiceEntries, currentOdometer, oilIntervalMiles]);

  const tireRemainingMiles = useMemo(() => {
    const last = sortedServiceEntries.find((s) => s.serviceType === "Tire Rotation");
    if (!last || currentOdometer === null) return null;
    return Math.round(tireRotationIntervalMiles - (currentOdometer - last.odometerReading));
  }, [sortedServiceEntries, currentOdometer, tireRotationIntervalMiles]);

  const mlDiagnostics = useMemo(
    () =>
      analyzeTelemetry(fuelEntries, {
        vehicle: selectedVehicle,
        serviceEntries,
      }),
    [fuelEntries, selectedVehicle, serviceEntries],
  );

  const alerts = useMemo(() => {
    const list = [];
    if (!selectedVehicle) return list;

    if (oilHealth < 20) {
      list.push({
        id: "oil",
        title: oilHealth <= 0 ? "OIL CHANGE OVERDUE" : "LOW OIL HEALTH",
        description: `Engine oil health at ${oilHealth}% (${oilIntervalMiles.toLocaleString()} mi interval). Schedule service soon.`,
        variant: oilHealth <= 0 ? "destructive" : "warning",
      });
    }

    if (sortedTireEntries.length >= 1) {
      const latest = sortedTireEntries[0];
      const lowTires = [
        { name: "FL", val: latest.frontLeft },
        { name: "FR", val: latest.frontRight },
        { name: "RL", val: latest.rearLeft },
        { name: "RR", val: latest.rearRight },
      ].filter((p) => p.val < lowTirePsi);
      if (lowTires.length > 0) {
        list.push({
          id: "tire-pressure",
          title: "LOW TIRE PRESSURE",
          description: `Below ${lowTirePsi} PSI threshold: ${lowTires.map((t) => `${t.name} (${t.val})`).join(", ")}.`,
          variant: "destructive",
        });
      }
    }

    const { drift, entries: mlEntries } = mlDiagnostics;
    const latestScored = [...mlEntries].reverse().find((e) => e.status !== "artifact");
    if (drift.trendStatus === "declining") {
      const desc =
        drift.yoYDeltaPct !== null
          ? `Efficiency down ${Math.abs(drift.yoYDeltaMpg).toFixed(1)} MPG (${drift.yoYDeltaPct}%) year-over-year. Check tires, filters, or hybrid/engine tune.`
          : `Efficiency trending ${drift.slopePer10kMiles.toFixed(1)} MPG per 10k mi. Check tires, filters, or engine tune.`;
      list.push({
        id: "ml-drift",
        title: "EFFICIENCY TREND DECLINING",
        description: desc,
        variant: "warning",
      });
    } else if (latestScored && latestScored.status === "degradation") {
      list.push({
        id: "ml-anomaly",
        title: "RECENT EFFICIENCY DROP",
        description: `${latestScored.day}: ${latestScored.mpg.toFixed(1)} MPG (${latestScored.reason}).`,
        variant: "warning",
      });
    }
    return list;
  }, [selectedVehicle, oilHealth, oilIntervalMiles, sortedTireEntries, lowTirePsi, mlDiagnostics]);

  const filteredFuel = useMemo(
    () => filterByRange(fuelEntries, "day", analyticsRange),
    [fuelEntries, analyticsRange],
  );

  const filteredService = useMemo(
    () => filterByRange(serviceEntries, "date", analyticsRange),
    [serviceEntries, analyticsRange],
  );

  const filteredReclaim = useMemo(
    () => filterByRange(reclaimEntries, "day", analyticsRange),
    [reclaimEntries, analyticsRange],
  );

  const fuelEfficiencyData = useMemo(() => {
    // Always compute dynamically against full fuelEntries so backdated edits reflect immediately
    const sorted = [...filteredFuel].sort(
      (a, b) => parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime(),
    );
    return sorted
      .map((e) => ({
        entry: e,
        mpg: calculateMPG(e, fuelEntries),
        ml: e.id ? mlDiagnostics.entryById.get(e.id) || null : null,
      }))
      .filter(({ mpg }) => mpg > 0)
      .map(({ entry: e, mpg, ml }) => ({
        id: e.id,
        date: shortDateFormatter.format(parseLocalDate(e.day)),
        mpg,
        status: ml?.status || "calibrating",
        reason: ml?.reason || "",
        isArtifact: ml?.status === "artifact",
      }));
  }, [filteredFuel, fuelEntries, mlDiagnostics]);

  const priceTrendData = useMemo(() => {
    const sorted = [...filteredFuel].sort(
      (a, b) => parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime(),
    );
    return sorted
      .map((e) => {
        const ppg =
          e.fuelPrice > 0
            ? e.fuelPrice
            : e.totalPrice > 0 && e.fuelQuantity > 0
              ? Number((e.totalPrice / e.fuelQuantity).toFixed(3))
              : 0;
        return {
          date: shortDateFormatter.format(parseLocalDate(e.day)),
          pricePerGallon: ppg,
        };
      })
      .filter((d) => d.pricePerGallon > 0);
  }, [filteredFuel]);

  const maintenanceSpendData = useMemo(() => {
    const categories = {};
    filteredService.forEach((s) => {
      categories[s.serviceType] = (categories[s.serviceType] || 0) + (s.totalCost || 0);
    });
    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  }, [filteredService]);

  const reimbursementStats = useMemo(() => {
    const fuelTotal = filteredFuel.reduce((sum, f) => sum + (f.totalPrice || 0), 0);
    const serviceTotal = filteredService.reduce((sum, s) => sum + (s.totalCost || 0), 0);
    const serviceReimbursed = filteredService.reduce(
      (sum, s) => sum + (s.reimbursable ? s.reimbursementAmount || 0 : 0),
      0,
    );
    const berryReclaim = filteredReclaim.reduce((sum, r) => sum + (r.amount || 0), 0);
    const grossTotal = fuelTotal + serviceTotal;
    const reimbursed = berryReclaim + serviceReimbursed;
    const net = grossTotal - reimbursed;

    const odometers = [
      ...filteredFuel.map((f) => f.odometer),
      ...filteredService.map((s) => s.odometerReading),
    ].filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0);

    const distanceDriven =
      odometers.length >= 2 ? Math.max(...odometers) - Math.min(...odometers) : 0;
    const costPerMile = distanceDriven > 0 ? net / distanceDriven : 0;

    return {
      total: fuelTotal,
      fuelTotal,
      serviceTotal,
      grossTotal,
      berryReclaim,
      serviceReimbursed,
      reimbursed,
      net,
      distanceDriven,
      costPerMile,
    };
  }, [filteredFuel, filteredService, filteredReclaim]);

  const contextValue = useMemo(
    () => ({
      analyticsRange,
      handleChangeRange,
      oilHealth,
      tireHealth,
      oilRemainingMiles,
      tireRemainingMiles,
      currentOdometer,
      oilIntervalMiles,
      tireRotationIntervalMiles,
      lowTirePsi,
      alerts,
      mlDiagnostics,
      fuelEfficiencyData,
      priceTrendData,
      maintenanceSpendData,
      reimbursementStats,
    }),
    [
      analyticsRange,
      handleChangeRange,
      oilHealth,
      tireHealth,
      oilRemainingMiles,
      tireRemainingMiles,
      currentOdometer,
      oilIntervalMiles,
      tireRotationIntervalMiles,
      lowTirePsi,
      alerts,
      mlDiagnostics,
      fuelEfficiencyData,
      priceTrendData,
      maintenanceSpendData,
      reimbursementStats,
    ],
  );

  return <AnalyticsContext value={contextValue}>{children}</AnalyticsContext>;
}
