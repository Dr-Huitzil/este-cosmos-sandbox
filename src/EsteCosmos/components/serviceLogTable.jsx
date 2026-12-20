import { memo, useMemo } from "react";
import { Wrench, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "../../util/fuel-utils";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { HoldToConfirmButton } from "../../ui/holdToConfirmButton";
import { SwipeActionRow } from "../../ui/swipeActionRow";
import { useDeleteCollapse } from "../../hooks/use-delete-collapse";
import styles from "./serviceLogTable.module.css";

/**
 * Renders a table of service/maintenance log entries with edit and delete actions.
 * Wrapped in React.memo - only re-renders when entries array reference changes.
 * @param {{ entries: Array }} props
 */
export const ServiceLogTable = memo(function ServiceLogTable({ entries = [] }) {
  const { handleEditServiceLog } = useUI();
  const { handleDeleteServiceLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);

  const sortedEntries = useMemo(
    () =>
      [...entries].sort((a, b) => {
        const d1 = parseLocalDate(b.date).getTime();
        const d2 = parseLocalDate(a.date).getTime();
        if (d1 !== d2) return d1 - d2;
        return (b.odometerReading || 0) - (a.odometerReading || 0);
      }),
    [entries],
  );

  if (entries.length === 0) {
    return (
      <div className={styles.emptyState}>
        <Wrench className={styles.emptyIcon} />
        <h3 className={styles.emptyTitle}>NO RECORDS</h3>
        <p className={styles.emptySubtitle}>
          Keep your vehicle trip-ready by logging maintenance
        </p>
      </div>
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.mobileList}>
        {sortedEntries.map((entry) => (
          <SwipeActionRow
            key={entry.id}
            editLabel={`Edit service ${entry.serviceType} on ${entry.date}`}
            deleteLabel={`Delete service ${entry.serviceType} on ${entry.date}`}
            isCollapsing={isCollapsing(entry.id)}
            onEdit={() => handleEditServiceLog(entry)}
            onDelete={() => triggerCollapse(entry.id, () => handleDeleteServiceLog(entry))}
          >
            <div className={styles.mobileLeft}>
              <span className={styles.mobileTitleRow}>
                <span className={styles.mobilePrimary}>{entry.serviceType}</span>
                {entry.reimbursable && (
                  <span
                    className={styles.reimbursableBadge}
                    title={`Reimbursable: ${formatCurrency(entry.reimbursementAmount || 0)}`}
                  >
                    <CheckCircle2 size={10} />
                  </span>
                )}
              </span>
              <span className={styles.mobileSub}>
                {format(parseLocalDate(entry.date), "MMM dd, yy")}
              </span>
            </div>
            <div className={styles.mobileRight}>
              <span className={styles.totalCost}>{formatCurrency(entry.totalCost)}</span>
              <span className={styles.mobileStats}>
                {entry.odometerReading.toLocaleString()} mi
              </span>
            </div>
          </SwipeActionRow>
        ))}
      </div>
      <table className={styles.table}>
        <thead>
          <tr className={styles.headerRow}>
            <th className={styles.th}>SERVICE</th>
            <th className={styles.th}>DATE</th>
            <th className={styles.th}>ODOMETER</th>
            <th className={`${styles.th} ${styles.thRight}`}>COST</th>
            <th className={`${styles.th} ${styles.thRight}`}>ACTIONS</th>
          </tr>
        </thead>
        <tbody>
          {sortedEntries.map((entry) => (
            <tr
              key={entry.id}
              className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
            >
              <td className={styles.td} data-label="SERVICE">
                <div className={styles.cellStack}>
                  <div className={styles.serviceTypeRow}>
                    <span className={styles.serviceType}>
                      {entry.serviceType}
                    </span>
                    {entry.reimbursable && (
                      <span
                        className={styles.reimbursableBadge}
                        title={`Reimbursable: ${formatCurrency(entry.reimbursementAmount || 0)}`}
                      >
                        <CheckCircle2 size={12} />
                      </span>
                    )}
                  </div>
                </div>
              </td>
              <td className={styles.td} data-label="DATE">
                {format(parseLocalDate(entry.date), "MMM dd, yyyy")}
              </td>
              <td className={`${styles.td} ${styles.tdMono}`} data-label="ODOMETER">
                {entry.odometerReading.toLocaleString()}
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="COST">
                <div className={styles.costStack}>
                  <span className={styles.totalCost}>
                    {formatCurrency(entry.totalCost)}
                  </span>
                  {entry.reimbursable && (
                    <span className={styles.netCost}>
                      Net:{" "}
                      {formatCurrency(
                        entry.totalCost - (entry.reimbursementAmount || 0),
                      )}
                    </span>
                  )}
                </div>
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                <div className={styles.rowActions}>
                  <button
                    type="button"
                    className={styles.rowActionBtn}
                    aria-label={`Edit service ${entry.serviceType} on ${entry.date}`}
                    title="Edit service record"
                    onClick={() => handleEditServiceLog(entry)}
                  >
                    <Pencil size={14} />
                  </button>
                  <HoldToConfirmButton
                    className={`${styles.rowActionBtn} ${styles.rowActionDanger}`}
                    aria-label={`Delete service ${entry.serviceType} on ${entry.date}`}
                    title="Delete service record"
                    durationMs={650}
                    onConfirm={() => triggerCollapse(entry.id, () => handleDeleteServiceLog(entry))}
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
