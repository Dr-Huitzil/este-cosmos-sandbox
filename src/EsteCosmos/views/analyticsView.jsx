import { memo, useMemo } from "react";
import { PlusCircle } from "lucide-react";
import {
  Line,
  LineChart as ReChartsLineChart,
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
import { formatCurrency } from "@/util/fuel-utils";
import {
  convertCostPerDistance,
  convertEfficiency,
  convertPricePerVolume,
  distanceUnitLabel,
  efficiencyUnitLabel,
  formatDistance,
  volumeUnitLabel,
} from "@/util/units";
import { NumberOdometer } from "@/ui/numberOdometer";
import { useAnalytics } from "@/contexts/useAnalytics";
import { useFleet } from "@/contexts/useFleet";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import styles from "./analyticsView.module.css";

const AXIS_TICK = { fontWeight: "bold", fontSize: 10, fill: "hsl(var(--foreground))" };
const LINE_DOT = { r: 5, fill: "hsl(var(--foreground))" };
const CHART_MARGIN = { top: 0, right: 10, left: -24, bottom: 0 };
const TOOLTIP_STYLE = {
  backgroundColor: "hsl(var(--popover))",
  color: "hsl(var(--popover-foreground))",
  border: "4px solid hsl(var(--foreground))",
  borderRadius: "var(--radius)",
  boxShadow: "8px 8px 0px hsl(var(--shadow))",
};
const TOOLTIP_STYLE_PIE = { ...TOOLTIP_STYLE, boxShadow: "6px 6px 0px hsl(var(--shadow))" };
const TOOLTIP_LABEL_STYLE = { fontWeight: 900, color: "hsl(var(--primary-text))" };
const LEGEND_STYLE = {
  fontWeight: 900,
  fontSize: "10px",
  textTransform: "uppercase",
  color: "hsl(var(--foreground))",
};
const PIE_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--secondary))",
  "hsl(var(--third))",
  "hsl(var(--foreground))",
];

/**
 * Analytics (Systems) view — efficiency, fuel price trend, maintenance breakdown, TCO, and Berry Reclaim.
 */
export const AnalyticsView = memo(function AnalyticsView() {
  const { openModal } = useModal();
  const { unitSystem } = useTheme();
  const { selectedVehicle } = useFleet();
  const {
    analyticsRange,
    handleChangeRange,
    fuelEfficiencyData,
    priceTrendData,
    maintenanceSpendData,
    reimbursementStats,
  } = useAnalytics();

  const effUnit = efficiencyUnitLabel(unitSystem);
  const distUnit = distanceUnitLabel(unitSystem);
  const volUnit = volumeUnitLabel(unitSystem);

  const chartEfficiencyData = useMemo(
    () =>
      fuelEfficiencyData.map((d) => ({
        date: d.date,
        efficiency: convertEfficiency(d.mpg, unitSystem),
      })),
    [fuelEfficiencyData, unitSystem],
  );

  const chartPriceData = useMemo(
    () =>
      priceTrendData.map((d) => ({
        date: d.date,
        price: convertPricePerVolume(d.pricePerGallon, unitSystem),
      })),
    [priceTrendData, unitSystem],
  );

  const costPerDistance = convertCostPerDistance(reimbursementStats.costPerMile, unitSystem);

  return (
    <div className={sharedStyles.viewPad}>
      <div className={styles.analyticsTopRow}>
        <h2 className={sharedStyles.viewTitle}>
          SYSTEM<span className={sharedStyles.viewTitleSecondary}>STATS</span>
        </h2>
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

      {!selectedVehicle ? (
        <div className={`${sharedStyles.retroCard} ${styles.emptyAnalytics}`}>
          <p className={styles.emptyAnalyticsText}>
            Enlist a vehicle to unlock efficiency trends, TCO, and Berry Reclaim stats.
          </p>
          <button
            type="button"
            className={sharedStyles.retroBtn}
            onClick={() => openModal("vehicle")}
          >
            <PlusCircle size={18} /> ENLIST VEHICLE
          </button>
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
              <span className={styles.kpiLabel}>BERRY RECLAIMED</span>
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
              <h3 className={styles.chartTitle}>EFFICIENCY ({effUnit.toUpperCase()})</h3>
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
                        dot={LINE_DOT}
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
                        dot={LINE_DOT}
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
              <h3 className={`${styles.chartTitle} ${styles.bountyTitle}`}>BERRY RECLAIM</h3>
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
                  <span className={styles.bountyLabel}>BERRY DEPOSITS</span>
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
        </div>
      )}
    </div>
  );
});

export default AnalyticsView;
