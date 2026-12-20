import { memo, useMemo, useState } from "react";
import { Banknote, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "../../util/fuel-utils";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { HoldToConfirmButton } from "../../ui/holdToConfirmButton";
import { SwipeActionRow } from "../../ui/swipeActionRow";
import { useDeleteCollapse } from "../../hooks/use-delete-collapse";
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
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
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
      <div className={styles.mobileList}>
        {displayedEntries.map((entry) => (
          <SwipeActionRow
            key={entry.id}
            editLabel={`Edit reclaim ${entry.day}`}
            deleteLabel={`Delete reclaim ${entry.day}`}
            isCollapsing={isCollapsing(entry.id)}
            onEdit={() => handleEditReclaim(entry)}
            onDelete={() => triggerCollapse(entry.id, () => handleDeleteReclaim(entry))}
          >
            <div className={styles.mobileLeft}>
              <span className={styles.mobilePrimary}>
                {format(parseLocalDate(entry.day), "MMM dd, yy")}
              </span>
              <span className={styles.mobileSub}>
                {entry.description || "NO MEMO"}
              </span>
            </div>
            <div className={styles.mobileRight}>
              <span className={`${styles.tdMono} ${styles.reclaimAmount}`}>
                +{formatCurrency(entry.amount)}
              </span>
            </div>
          </SwipeActionRow>
        ))}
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
            <tr
              key={entry.id}
              className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
            >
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
                  <HoldToConfirmButton
                    className={`${styles.rowActionBtn} ${styles.rowActionDanger}`}
                    aria-label={`Delete reclaim ${entry.day}`}
                    title="Delete reclaim"
                    durationMs={650}
                    onConfirm={() => triggerCollapse(entry.id, () => handleDeleteReclaim(entry))}
                  >
                    <Trash2 size={14} />
                  </HoldToConfirmButton>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
