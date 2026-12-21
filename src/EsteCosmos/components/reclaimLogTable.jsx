import { memo, useMemo, useState } from "react";
import { Banknote } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "@/util/fuel-utils";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { TableToolbar, RowActions, EmptyState } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
// Reuse fuelLogTable CSS for consistent styling between tables
import styles from "./fuelLogTable.module.css";

const PAGE_OPTIONS = ["5", "10", "25", "50", "100", "all"];

/**
 * Render a table of pre-sorted reimbursement entries with search, paging, and CRUD.
 */
export const ReclaimLogTable = memo(function ReclaimLogTable({ entries = [] }) {
  const { openModal } = useModal();
  const { handleDeleteReclaim } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const [pageSize, setPageSize] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter((entry) => {
      const haystack = `${entry.day || ""} ${entry.description || ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [entries, searchQuery]);

  const displayedRows = useMemo(() => {
    const slice =
      pageSize === "all"
        ? filteredEntries
        : filteredEntries.slice(0, parseInt(pageSize, 10));
    return slice.map((entry) => ({
      entry,
      localDate: parseLocalDate(entry.day),
    }));
  }, [filteredEntries, pageSize]);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Banknote className={`${styles.emptyIcon} ${styles.reclaimIcon}`} />}
        title="NO REIMBURSEMENTS"
        subtitle="No reimbursement deposits logged yet"
        classNames={styles}
      />
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <TableToolbar
        searchValue={searchQuery}
        onSearchChange={(e) => setSearchQuery(e.target.value)}
        searchPlaceholder="Search memo or date..."
        searchLabel="Search reimbursement entries"
        pageSize={pageSize}
        onPageSizeChange={(e) => setPageSize(e.target.value)}
        pageSizeOptions={PAGE_OPTIONS}
        totalCount={entries.length}
        filteredCount={filteredEntries.length}
      />
      {displayedRows.length === 0 ? (
        <EmptyState
          icon={<Banknote className={`${styles.emptyIcon} ${styles.reclaimIcon}`} />}
          title="NO MATCHES"
          subtitle="Try adjusting your search"
          classNames={styles}
        />
      ) : (
        <>
          <div className={styles.mobileList}>
            {displayedRows.map(({ entry, localDate }) => (
              <SwipeActionRow
                key={entry.id}
                editLabel={`Edit reimbursement ${entry.day}`}
                deleteLabel={`Delete reimbursement ${entry.day}`}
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
                      editLabel={`Edit reimbursement ${entry.day}`}
                      deleteLabel={`Delete reimbursement ${entry.day}`}
                      editTitle="Edit reimbursement"
                      deleteTitle="Delete reimbursement"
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
        </>
      )}
    </div>
  );
});
