import { useState, useMemo, useCallback } from "react";
import { useFleet } from "./useFleet";
import { calculateHealth, calculateMPG, parseLocalDate } from "@/util/fuel-utils";
import { LOW_TIRE_PSI } from "@/util/constants";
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

  const [analyticsRange, setAnalyticsRange] = useState("14");
  const handleChangeRange = useCallback((e) => setAnalyticsRange(e.target.value), []);

  const oilHealth = useMemo(
    () => calculateHealth(sortedServiceEntries, "Oil Change", 5000, sortedFuelEntries),
    [sortedServiceEntries, sortedFuelEntries],
  );

  const thrusterHealth = useMemo(
    () => calculateHealth(sortedServiceEntries, "Tire Rotation", 7500, sortedFuelEntries),
    [sortedServiceEntries, sortedFuelEntries],
  );

  const alerts = useMemo(() => {
    const list = [];
    if (!selectedVehicle) return list;

    if (oilHealth < 20) {
      list.push({
        id: "oil",
        title: oilHealth <= 0 ? "CRITICAL: ENGINE FAILURE" : "WARNING: LOW ENGINE INTEGRITY",
        description: `Engine health at ${oilHealth}%. Immediate service required.`,
        variant: oilHealth <= 0 ? "destructive" : "warning",
      });
    }

    if (sortedTireEntries.length >= 1) {
      const latest = sortedTireEntries[0];
      const lowTires = [
        { name: "PF", val: latest.frontLeft },
        { name: "SF", val: latest.frontRight },
        { name: "PA", val: latest.rearLeft },
        { name: "SA", val: latest.rearRight },
      ].filter((p) => p.val < LOW_TIRE_PSI);
      if (lowTires.length > 0) {
        list.push({
          id: "tire-leak",
          title: "TIRE LEAK DETECTED",
          description: `Low pressure detected in: ${lowTires.map((t) => t.name).join(", ")}.`,
          variant: "destructive",
        });
      }
    }
    return list;
  }, [selectedVehicle, oilHealth, sortedTireEntries]);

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
    // Pass full fuelEntries so calculateMPG can walk back to the prior full fill-up
    const sorted = [...filteredFuel].sort(
      (a, b) => parseLocalDate(a.day).getTime() - parseLocalDate(b.day).getTime(),
    );
    return sorted
      .map((e) => ({
        entry: e,
        mpg: e.mileage > 0 ? e.mileage : calculateMPG(e, fuelEntries),
      }))
      .filter(({ mpg }) => mpg > 0)
      .map(({ entry: e, mpg }) => ({
        date: shortDateFormatter.format(parseLocalDate(e.day)),
        mpg,
      }));
  }, [filteredFuel, fuelEntries]);

  const maintenanceSpendData = useMemo(() => {
    const categories = {};
    filteredService.forEach((s) => {
      categories[s.serviceType] = (categories[s.serviceType] || 0) + s.totalCost;
    });
    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  }, [filteredService]);

  const reimbursementStats = useMemo(() => {
    const total = filteredFuel.reduce((sum, f) => sum + (f.totalPrice || 0), 0);
    const reimbursed = filteredReclaim.reduce((sum, r) => sum + (r.amount || 0), 0);
    return { total, reimbursed, net: total - reimbursed };
  }, [filteredFuel, filteredReclaim]);

  const contextValue = useMemo(
    () => ({
      analyticsRange,
      handleChangeRange,
      oilHealth,
      thrusterHealth,
      alerts,
      fuelEfficiencyData,
      maintenanceSpendData,
      reimbursementStats,
    }),
    [
      analyticsRange,
      handleChangeRange,
      oilHealth,
      thrusterHealth,
      alerts,
      fuelEfficiencyData,
      maintenanceSpendData,
      reimbursementStats,
    ],
  );

  return <AnalyticsContext value={contextValue}>{children}</AnalyticsContext>;
}
