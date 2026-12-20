import { memo, useMemo, useState } from "react";
import { Banknote } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "@/util/fuel-utils";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { PageSizeSelect, RowActions, EmptyState } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
// Reuse fuelLogTable CSS for consistent styling between the two tables
import styles from "./fuelLogTable.module.css";

const PAGE_OPTIONS = ["5", "10", "25", "50", "100", "all"];

/**
 * Render a table of pre-sorted reimbursement (Berry Reclaim) entries with edit and delete actions.
 */
export const ReclaimLogTable = memo(function ReclaimLogTable({ entries = [] }) {
  const { openModal } = useModal();
  const { handleDeleteReclaim } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const [pageSize, setPageSize] = useState("5");

  const displayedRows = useMemo(() => {
    const slice = pageSize === "all" ? entries : entries.slice(0, parseInt(pageSize, 10));
    return slice.map((entry) => ({
      entry,
      localDate: parseLocalDate(entry.day),
    }));
  }, [entries, pageSize]);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Banknote className={`${styles.emptyIcon} ${styles.reclaimIcon}`} />}
        title="NO RECLAIMS"
        subtitle="No berry deposits cataloged"
        classNames={styles}
      />
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <PageSizeSelect
        value={pageSize}
        options={PAGE_OPTIONS}
        onChange={(e) => setPageSize(e.target.value)}
      />
      <div className={styles.mobileList}>
        {displayedRows.map(({ entry, localDate }) => (
          <SwipeActionRow
            key={entry.id}
            editLabel={`Edit reclaim ${entry.day}`}
            deleteLabel={`Delete reclaim ${entry.day}`}
            isCollapsing={isCollapsing(entry.id)}
            onEdit={() => openModal("reclaim", entry)}
            onDelete={() => triggerCollapse(entry.id, () => handleDeleteReclaim(entry))}
          >
            <div className={styles.mobileLeft}>
              <span className={styles.mobilePrimary}>{format(localDate, "MMM dd, yy")}</span>
              <span className={styles.mobileSub}>{entry.description || "NO MEMO"}</span>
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
          {displayedRows.map(({ entry, localDate }) => (
            <tr
              key={entry.id}
              className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
            >
              <td className={styles.td} data-label="DATE">
                <span className={styles.cellPrimary}>{format(localDate, "MMM dd, yyyy")}</span>
              </td>
              <td className={styles.td} data-label="MEMO">
                {entry.description || <span className={styles.partialLabel}>NO MEMO</span>}
              </td>
              <td
                className={`${styles.td} ${styles.tdRight} ${styles.tdMono} ${styles.reclaimAmount}`}
                data-label="AMOUNT"
              >
                +{formatCurrency(entry.amount)}
              </td>
              <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                <RowActions
                  editLabel={`Edit reclaim ${entry.day}`}
                  deleteLabel={`Delete reclaim ${entry.day}`}
                  editTitle="Edit reclaim"
                  deleteTitle="Delete reclaim"
                  rowClassName={styles.rowActions}
                  btnClassName={styles.rowActionBtn}
                  dangerClassName={styles.rowActionDanger}
                  onEdit={() => openModal("reclaim", entry)}
                  onDelete={() => triggerCollapse(entry.id, () => handleDeleteReclaim(entry))}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});
