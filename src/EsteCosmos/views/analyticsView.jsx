import { memo } from "react";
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
import { NumberOdometer } from "@/ui/numberOdometer";
import { useAnalytics } from "@/contexts/useAnalytics";
import sharedStyles from "@/EsteCosmos/esteCosmos.module.css";
import styles from "./analyticsView.module.css";

const AXIS_TICK = { fontWeight: "bold", fontSize: 10, fill: "hsl(var(--foreground))" };
const LINE_DOT = { r: 5, fill: "hsl(var(--foreground))" };
const CHART_MARGIN = { top: 0, right: 10, left: -40, bottom: 0 };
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
const PIE_COLORS = ["hsl(var(--primary))", "hsl(var(--secondary))", "hsl(var(--third))"];

/**
 * Analytics view — efficiency line chart, maintenance spend pie chart, bounty reclaim stats.
 */
export const AnalyticsView = memo(function AnalyticsView() {
  const {
    analyticsRange,
    handleChangeRange,
    fuelEfficiencyData,
    maintenanceSpendData,
    reimbursementStats,
  } = useAnalytics();

  return (
    <div className={sharedStyles.viewPad}>
      <div className={styles.analyticsTopRow}>
        <h2 className={sharedStyles.viewTitle}>
          SYSTEM<span className={sharedStyles.viewTitleSecondary}>STATS</span>
        </h2>
        <select className={styles.rangeSelect} value={analyticsRange} onChange={handleChangeRange}>
          {DATE_RANGES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.analyticsGrid}>
        <div className={`${sharedStyles.retroCard} ${styles.chartCard}`}>
          <h3 className={styles.chartTitle}>EFFICIENCY PROPAGATION</h3>
          <div className={styles.chartArea}>
            {fuelEfficiencyData.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <ReChartsLineChart data={fuelEfficiencyData} margin={CHART_MARGIN}>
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
                    dataKey="mpg"
                    name="EFFICIENCY (MPG)"
                    stroke="hsl(var(--primary))"
                    strokeWidth={4}
                    dot={LINE_DOT}
                  />
                </ReChartsLineChart>
              </ResponsiveContainer>
            ) : (
              <div className={styles.chartEmpty}>
                <p>Insufficient Telemetry Data</p>
              </div>
            )}
          </div>
        </div>

        <div className={styles.analyticsBottomRow}>
          <div className={`${sharedStyles.retroCard} ${styles.pieCard}`}>
            <h3 className={styles.chartTitle}>CREDIT ALLOCATION</h3>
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
                    <ReChartsTooltip contentStyle={TOOLTIP_STYLE_PIE} />
                    <Legend verticalAlign="bottom" height={36} wrapperStyle={LEGEND_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className={styles.chartEmpty}>
                  <p>No Refit Expenditure Data</p>
                </div>
              )}
            </div>
          </div>

          <div className={`${sharedStyles.retroCard} ${styles.bountyCard}`}>
            <h3 className={`${styles.chartTitle} ${styles.bountyTitle}`}>BERRY RECLAIM</h3>
            <div className={styles.bountyRows}>
              <div className={styles.bountyRow}>
                <span className={styles.bountyLabel}>GROSS FUEL EXPENDITURE</span>
                <span className={styles.bountyAmount}>
                  <NumberOdometer value={formatCurrency(reimbursementStats.total)} />
                </span>
              </div>
              <div className={styles.bountyRow}>
                <span className={styles.bountyLabel}>COMMISSION RECLAIM</span>
                <span className={`${styles.bountyAmount} ${styles.bountyReclaim}`}>
                  <NumberOdometer value={`+${formatCurrency(reimbursementStats.reimbursed)}`} />
                </span>
              </div>
              <div className={`${styles.bountyRow} ${styles.bountyNetRow}`}>
                <span className={styles.bountyNetLabel}>NET VOID LOSS</span>
                <span className={styles.bountyNet}>
                  <NumberOdometer value={formatCurrency(reimbursementStats.net)} />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default AnalyticsView;
