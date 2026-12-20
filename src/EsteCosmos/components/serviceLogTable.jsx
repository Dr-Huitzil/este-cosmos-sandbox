import { memo, useMemo, useState } from "react";
import { Wrench, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, parseLocalDate } from "@/util/fuel-utils";
import { formatDistance } from "@/util/units";
import { useModal, useNavigation, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { TableToolbar, ViewAllFooter, RowActions, EmptyState } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "./serviceLogTable.module.css";

/**
 * Renders a table of pre-sorted service/maintenance log entries with edit and delete actions.
 * Compact mode displays the 5 most recent records on the Dashboard overview.
 */
export const ServiceLogTable = memo(function ServiceLogTable({ entries = [], compact = false }) {
  const { openModal } = useModal();
  const { setCurrentView } = useNavigation();
  const { unitSystem } = useTheme();
  const { handleDeleteServiceLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const [pageSize, setPageSize] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const typeFilterOptions = useMemo(() => {
    const types = [...new Set(entries.map((e) => e.serviceType).filter(Boolean))].sort();
    return [{ value: "all", label: "ALL TYPES" }, ...types.map((t) => ({ value: t, label: t }))];
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (compact) return entries;
    const query = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (typeFilter !== "all" && entry.serviceType !== typeFilter) return false;
      if (!query) return true;
      const haystack = `${entry.serviceType || ""} ${entry.provider || ""} ${entry.description || ""} ${entry.date || ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [entries, compact, searchQuery, typeFilter]);

  const rows = useMemo(() => {
    const slice = compact
      ? filteredEntries.slice(0, 5)
      : pageSize === "all"
        ? filteredEntries
        : filteredEntries.slice(0, parseInt(pageSize, 10));
    return slice.map((entry) => ({
      entry,
      localDate: parseLocalDate(entry.date),
    }));
  }, [filteredEntries, compact, pageSize]);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Wrench className={styles.emptyIcon} />}
        title="NO SERVICE RECORDS"
        subtitle="Keep your vehicle trip-ready by logging maintenance"
        classNames={styles}
      />
    );
  }

  return (
    <div className={styles.tableWrapper}>
      {!compact && (
        <TableToolbar
          searchValue={searchQuery}
          onSearchChange={(e) => setSearchQuery(e.target.value)}
          searchPlaceholder="Search service, provider, notes..."
          searchLabel="Search service records"
          filterValue={typeFilter}
          onFilterChange={(e) => setTypeFilter(e.target.value)}
          filterOptions={typeFilterOptions}
          filterLabel="Filter service records by type"
          pageSize={pageSize}
          onPageSizeChange={(e) => setPageSize(e.target.value)}
          totalCount={entries.length}
          filteredCount={filteredEntries.length}
        />
      )}
      {rows.length === 0 ? (
        <EmptyState
          icon={<Wrench className={styles.emptyIcon} />}
          title="NO MATCHES"
          subtitle="Try adjusting your search or filter"
          classNames={styles}
        />
      ) : (
        <>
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
                        title={`Berry Reclaim: ${formatCurrency(entry.reimbursementAmount || 0)}`}
                      >
                        <CheckCircle2 size={10} />
                      </span>
                    )}
                  </span>
                  <span className={styles.mobileSub}>
                    {format(localDate, "MMM dd, yy")}
                    {entry.provider ? ` · ${entry.provider}` : ""}
                  </span>
                </div>
                <div className={styles.mobileRight}>
                  <span className={styles.totalCost}>{formatCurrency(entry.totalCost)}</span>
                  <span className={styles.mobileStats}>
                    {formatDistance(entry.odometerReading, unitSystem)}{" "}
                    {unitSystem === "metric" ? "km" : "mi"}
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
                <th className={styles.th}>ODO ({unitSystem === "metric" ? "KM" : "MI"})</th>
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
                            title={`Berry Reclaim: ${formatCurrency(entry.reimbursementAmount || 0)}`}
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
                    {formatDistance(entry.odometerReading, unitSystem)}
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
                      onDelete={() =>
                        triggerCollapse(entry.id, () => handleDeleteServiceLog(entry))
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {compact && (
        <ViewAllFooter
          totalCount={entries.length}
          shownCount={5}
          onClick={() => setCurrentView("logs")}
        />
      )}
    </div>
  );
});
