import { memo, useMemo, useState } from "react";
import { MapPin, Zap, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import {
  formatCurrency,
  calculateMPG,
  parseLocalDate,
  sortFuelEntries,
} from "../../util/fuel-utils";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import styles from "./fuelLogTable.module.css";

/**
 * Render a table of fuel log entries with edit and delete actions.
 * Wrapped in React.memo - only re-renders when entries reference changes.
 * @param {{ entries: Array }} props
 */
export const FuelLogTable = memo(function FuelLogTable({ entries = [] }) {
  const { handleEditFuelLog } = useUI();
  const { handleDeleteFuelLog } = useFleet();
  const [pageSize, setPageSize] = useState("5");

  const sortedEntries = useMemo(() => sortFuelEntries(entries), [entries]);

  const displayedEntries = useMemo(() => {
    if (pageSize === "all") return sortedEntries;
    return sortedEntries.slice(0, parseInt(pageSize, 10));
  }, [sortedEntries, pageSize]);

  if (entries.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Zap className={styles.emptyIcon} />
        <h3 className={styles.emptyTitle}>NO TELEMETRY</h3>
        <p className={styles.emptySubtitle}>Initialize reactor logging</p>
      </div>
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.tableHeaderControls}>
        <label className={styles.pageSelectLabel}>
          SHOW:
          <select
            className={styles.pageSelect}
            value={pageSize}
            onChange={(e) => setPageSize(e.target.value)}
          >
            <option value="5">5</option>
            <option value="10">10</option>
            <option value="25">25</option>
            <option value="100">100</option>
            <option value="all">ALL</option>
          </select>
        </label>
      </div>
      <table className={styles.table}>
        <thead>
          <tr className={styles.headerRow}>
            <th className={styles.th}>FUEL STATION</th>
            <th className={styles.th}>ODO</th>
            <th className={styles.th}>VOL</th>
            <th className={styles.th}>CR</th>
            <th className={`${styles.th} ${styles.thRight}`}>EFF</th>
            <th className={`${styles.th} ${styles.thRight}`}>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          {displayedEntries.map((entry) => {
            const dynamicMPG = calculateMPG(entry, entries);
            return (
              <tr key={entry.id} className={styles.row}>
                <td className={styles.td} data-label="DATE / STATION">
                  <div className={styles.cellStack}>
                    <span className={styles.cellPrimary}>
                      {format(parseLocalDate(entry.day), "MMM dd, yyyy")}
                    </span>
                    {entry.gasStation && (
                      <span className={styles.cellSecondary}>
                        <MapPin size={10} /> {entry.gasStation}
                      </span>
                    )}
                  </div>
                </td>
                <td className={`${styles.td} ${styles.tdMono}`} data-label="ODO">
                  {entry.odometer?.toLocaleString()}
                </td>
                <td className={styles.td} data-label="VOL">{entry.fuelQuantity}</td>
                <td className={`${styles.td} ${styles.tdPrice}`} data-label="COST">
                  {formatCurrency(entry.totalPrice)}
                </td>
                <td className={`${styles.td} ${styles.tdRight}`} data-label="EFF">
                  {dynamicMPG > 0 ? (
                    <span className={styles.effBadge}>{dynamicMPG} mpg</span>
                  ) : (
                    <span className={styles.partialLabel}>
                      {entry.isFull ? "FULL TANK" : "PARTIAL"}
                    </span>
                  )}
                </td>
                <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={styles.rowActionBtn}
                      aria-label={`Edit fuel log ${entry.day}`}
                      title="Edit fuel log"
                      onClick={() => handleEditFuelLog(entry)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.rowActionBtn} ${styles.rowActionDanger}`}
                      aria-label={`Delete fuel log ${entry.day}`}
                      title="Delete fuel log"
                      onClick={() => handleDeleteFuelLog(entry)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
});
