import { memo, useMemo, useState } from "react";
import { Banknote, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "../../util/fuel-utils";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
// We safely reuse the fuelLogTable CSS for consistent UI between the two tables
import styles from "./fuelLogTable.module.css";

/**
 * Render a table of reimbursement (Berry Reclaim) entries with edit and delete actions.
 * Wrapped in React.memo - only re-renders when entries reference changes.
 * @param {{ entries: Array }} props
 */
export const ReclaimLogTable = memo(function ReclaimLogTable({ entries = [] }) {
  const { handleEditReclaim } = useUI();
  const { handleDeleteReclaim } = useFleet();
  const [pageSize, setPageSize] = useState("5");

  const sortedEntries = useMemo(
    () =>
      [...entries].sort(
        (a, b) => parseLocalDate(b.day).getTime() - parseLocalDate(a.day).getTime()
      ),
    [entries],
  );

  const displayedEntries = useMemo(() => {
    if (pageSize === "all") return sortedEntries;
    return sortedEntries.slice(0, parseInt(pageSize, 10));
  }, [sortedEntries, pageSize]);

  if (entries.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Banknote
          className={`${styles.emptyIcon} ${styles.reclaimIcon}`}
        />
        <h3 className={styles.emptyTitle}>NO RECLAIMS</h3>
        <p className={styles.emptySubtitle}>No berry deposits cataloged</p>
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
            <option value="50">50</option>
            <option value="100">100</option>
            <option value="all">ALL</option>
          </select>
        </label>
      </div>
      <table className={styles.table}>
        <thead>
          <tr className={styles.headerRow}>
            <th className={styles.th}>DATE</th>
            <th className={styles.th}>MEMO</th>
            <th className={`${styles.th} ${styles.thRight}`}>AMOUNT</th>
            <th className={`${styles.th} ${styles.thRight}`}>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          {displayedEntries.map((entry) => (
            <tr key={entry.id} className={styles.row}>
              <td className={styles.td} data-label="DATE">
                <span className={styles.cellPrimary}>
                  {format(parseLocalDate(entry.day), "MMM dd, yyyy")}
                </span>
              </td>
              <td className={styles.td} data-label="MEMO">
                {entry.description || (
                  <span className={styles.partialLabel}>NO MEMO</span>
                )}
              </td>
              <td
                className={`${styles.td} ${styles.tdRight} ${styles.tdMono} ${styles.reclaimAmount}`}
                data-label="AMOUNT"
              >
                +{formatCurrency(entry.amount)}
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                <div className={styles.rowActions}>
                  <button
                    type="button"
                    className={styles.rowActionBtn}
                    aria-label={`Edit reclaim ${entry.day}`}
                    title="Edit reclaim"
                    onClick={() => handleEditReclaim(entry)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${styles.rowActionBtn} ${styles.rowActionDanger}`}
                    aria-label={`Delete reclaim ${entry.day}`}
                    title="Delete reclaim"
                    onClick={() => handleDeleteReclaim(entry)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
