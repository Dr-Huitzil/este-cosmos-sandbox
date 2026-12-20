import { memo, useMemo } from "react";
import { Wrench, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "@/util/fuel-utils";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { RowActions, EmptyState } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "./serviceLogTable.module.css";

/**
 * Renders a table of pre-sorted service/maintenance log entries with edit and delete actions.
 */
export const ServiceLogTable = memo(function ServiceLogTable({ entries = [] }) {
  const { openModal } = useModal();
  const { handleDeleteServiceLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);

  const rows = useMemo(
    () =>
      entries.map((entry) => ({
        entry,
        localDate: parseLocalDate(entry.date),
      })),
    [entries],
  );

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Wrench className={styles.emptyIcon} />}
        title="NO RECORDS"
        subtitle="Keep your vehicle trip-ready by logging maintenance"
        classNames={styles}
      />
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <div className={styles.mobileList}>
        {rows.map(({ entry, localDate }) => (
          <SwipeActionRow
            key={entry.id}
            editLabel={`Edit service ${entry.serviceType} on ${entry.date}`}
            deleteLabel={`Delete service ${entry.serviceType} on ${entry.date}`}
            isCollapsing={isCollapsing(entry.id)}
            onEdit={() => openModal("service", entry)}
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
              <span className={styles.mobileSub}>{format(localDate, "MMM dd, yy")}</span>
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
          {rows.map(({ entry, localDate }) => (
            <tr
              key={entry.id}
              className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
            >
              <td className={styles.td} data-label="SERVICE">
                <div className={styles.cellStack}>
                  <div className={styles.serviceTypeRow}>
                    <span className={styles.serviceType}>{entry.serviceType}</span>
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
                {format(localDate, "MMM dd, yyyy")}
              </td>
              <td className={`${styles.td} ${styles.tdMono}`} data-label="ODOMETER">
                {entry.odometerReading.toLocaleString()}
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="COST">
                <div className={styles.costStack}>
                  <span className={styles.totalCost}>{formatCurrency(entry.totalCost)}</span>
                  {entry.reimbursable && (
                    <span className={styles.netCost}>
                      Net: {formatCurrency(entry.totalCost - (entry.reimbursementAmount || 0))}
                    </span>
                  )}
                </div>
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                <RowActions
                  editLabel={`Edit service ${entry.serviceType} on ${entry.date}`}
                  deleteLabel={`Delete service ${entry.serviceType} on ${entry.date}`}
                  editTitle="Edit service record"
                  deleteTitle="Delete service record"
                  rowClassName={styles.rowActions}
                  btnClassName={styles.rowActionBtn}
                  dangerClassName={styles.rowActionDanger}
                  onEdit={() => openModal("service", entry)}
                  onDelete={() => triggerCollapse(entry.id, () => handleDeleteServiceLog(entry))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
