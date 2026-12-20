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
import { HoldToConfirmButton } from "../../ui/holdToConfirmButton";
import { SwipeActionRow } from "../../ui/swipeActionRow";
import { useDeleteCollapse } from "../../hooks/use-delete-collapse";
import styles from "./fuelLogTable.module.css";

/**
 * Render a table of fuel log entries with edit and delete actions.
 * Wrapped in React.memo - only re-renders when entries reference changes.
 * @param {{ entries: Array }} props
 */
export const FuelLogTable = memo(function FuelLogTable({ entries = [] }) {
  const { handleEditFuelLog } = useUI();
  const { handleDeleteFuelLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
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
      <div className={styles.mobileList}>
        {displayedEntries.map((entry) => {
          const dynamicMPG = calculateMPG(entry, entries);
          return (
            <SwipeActionRow
              key={entry.id}
              editLabel={`Edit fuel log ${entry.day}`}
              deleteLabel={`Delete fuel log ${entry.day}`}
              isCollapsing={isCollapsing(entry.id)}
              onEdit={() => handleEditFuelLog(entry)}
              onDelete={() => triggerCollapse(entry.id, () => handleDeleteFuelLog(entry))}
            >
              <div className={styles.mobileLeft}>
                <span className={styles.mobilePrimary}>
                  {format(parseLocalDate(entry.day), "MMM dd, yy")}
                </span>
                <span className={styles.mobileSub}>
                  {entry.gasStation ? (
                    <>
                      <MapPin size={10} /> {entry.gasStation}
                    </>
                  ) : (
                    entry.isFull ? "FULL TANK" : "PARTIAL"
                  )}
                </span>
              </div>
              <div className={styles.mobileRight}>
                <div className={styles.mobileTopMeta}>
                  <span className={styles.tdPrice}>{formatCurrency(entry.totalPrice)}</span>
                  {dynamicMPG > 0 ? (
                    <span className={styles.effBadge}>{dynamicMPG} mpg</span>
                  ) : (
                    <span className={styles.partialLabel}>
                      {entry.isFull ? "FULL" : "PART"}
                    </span>
                  )}
                </div>
                <span className={styles.mobileStats}>
                  {entry.odometer?.toLocaleString()} mi · {entry.fuelQuantity}g
                </span>
              </div>
            </SwipeActionRow>
          );
        })}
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
              <tr
                key={entry.id}
                className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
              >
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
                    <HoldToConfirmButton
                      className={`${styles.rowActionBtn} ${styles.rowActionDanger}`}
                      aria-label={`Delete fuel log ${entry.day}`}
                      title="Delete fuel log"
                      durationMs={650}
                      onConfirm={() => triggerCollapse(entry.id, () => handleDeleteFuelLog(entry))}
                    >
                      <Trash2 size={14} />
                    </HoldToConfirmButton>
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
