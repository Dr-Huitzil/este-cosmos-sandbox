import { memo, useContext, useMemo, useState } from "react";
import { MapPin, Zap } from "lucide-react";
import { format } from "date-fns";
import { formatCurrency, buildMpgMap, parseLocalDate } from "@/util/fuel-utils";
import { formatDistance, formatEfficiency, formatVolume } from "@/util/units";
import { useModal, useNavigation, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { AnalyticsContext } from "@/contexts/useAnalytics";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { TableToolbar, ViewAllFooter, RowActions, EmptyState } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "./fuelLogTable.module.css";

const TANK_FILTER_OPTIONS = [
  { value: "all", label: "ALL FILLS" },
  { value: "full", label: "FULL TANK" },
  { value: "partial", label: "PARTIAL" },
];

const ML_BADGE_META = {
  degradation: { label: "DROP", classKey: "mlBadgeAlert" },
  watch: { label: "WATCH", classKey: "mlBadgeWarn" },
  artifact: { label: "CHECK", classKey: "mlBadgeArtifact" },
  high_efficiency: { label: "PEAK", classKey: "mlBadgePeak" },
};

/**
 * Render a table of pre-sorted fuel log entries with edit and delete actions.
 * Compact mode shows the 5 most recent entries for the Dashboard overview.
 */
export const FuelLogTable = memo(function FuelLogTable({ entries = [], compact = false }) {
  const { openModal } = useModal();
  const { setCurrentView } = useNavigation();
  const { unitSystem } = useTheme();
  const { handleDeleteFuelLog } = useFleet();
  const analytics = useContext(AnalyticsContext);
  const mlEntryById = analytics?.mlDiagnostics?.entryById;
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const [pageSize, setPageSize] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");
  const [tankFilter, setTankFilter] = useState("all");

  const filteredEntries = useMemo(() => {
    if (compact) return entries;
    const query = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (tankFilter === "full" && !entry.isFull) return false;
      if (tankFilter === "partial" && entry.isFull) return false;
      if (!query) return true;
      const haystack = `${entry.day || ""} ${entry.gasStation || ""} ${entry.notes || ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }, [entries, compact, searchQuery, tankFilter]);

  const mpgByEntry = useMemo(() => buildMpgMap(entries), [entries]);

  const displayedRows = useMemo(() => {
    const slice = compact
      ? filteredEntries.slice(0, 5)
      : pageSize === "all"
        ? filteredEntries
        : filteredEntries.slice(0, parseInt(pageSize, 10));
    return slice.map((entry) => ({
      entry,
      mpg: mpgByEntry.get(entry.id ?? entry) ?? 0,
      localDate: parseLocalDate(entry.day),
      ml: entry.id && mlEntryById ? mlEntryById.get(entry.id) || null : null,
    }));
  }, [filteredEntries, mpgByEntry, compact, pageSize, mlEntryById]);

  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<Zap className={styles.emptyIcon} />}
        title="NO FUEL LOGS"
        subtitle="Record your first fill-up to start tracking efficiency"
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
          searchPlaceholder="Search station, notes, date..."
          searchLabel="Search fuel logs"
          filterValue={tankFilter}
          onFilterChange={(e) => setTankFilter(e.target.value)}
          filterOptions={TANK_FILTER_OPTIONS}
          filterLabel="Filter fuel logs by tank fill type"
          pageSize={pageSize}
          onPageSizeChange={(e) => setPageSize(e.target.value)}
          totalCount={entries.length}
          filteredCount={filteredEntries.length}
        />
      )}
      {displayedRows.length === 0 ? (
        <EmptyState
          icon={<Zap className={styles.emptyIcon} />}
          title="NO MATCHES"
          subtitle="Try adjusting your search or filter"
          classNames={styles}
        />
      ) : (
        <>
          <div className={styles.mobileList}>
            {displayedRows.map(({ entry, mpg, localDate, ml }) => {
              const badge = ml ? ML_BADGE_META[ml.status] : null;
              return (
              <SwipeActionRow
                key={entry.id}
                editLabel={`Edit fuel log ${entry.day}`}
                deleteLabel={`Delete fuel log ${entry.day}`}
                isCollapsing={isCollapsing(entry.id)}
                onEdit={() => openModal("fuel", entry)}
                onDelete={() => triggerCollapse(entry.id, () => handleDeleteFuelLog(entry))}
              >
                <div className={styles.mobileLeft}>
                  <span className={styles.mobilePrimary}>{format(localDate, "MMM dd, yy")}</span>
                  <span className={styles.mobileSub}>
                    {entry.gasStation ? (
                      <>
                        <MapPin size={10} /> {entry.gasStation}
                      </>
                    ) : entry.isFull ? (
                      "FULL TANK"
                    ) : (
                      "PARTIAL"
                    )}
                  </span>
                  {entry.notes && <span className={styles.noteText}>{entry.notes}</span>}
                </div>
                <div className={styles.mobileRight}>
                  <div className={styles.mobileTopMeta}>
                    <span className={styles.tdPrice}>{formatCurrency(entry.totalPrice)}</span>
                    {mpg > 0 ? (
                      <span className={styles.effBadge}>{formatEfficiency(mpg, unitSystem)}</span>
                    ) : (
                      <span className={styles.partialLabel}>{entry.isFull ? "FULL" : "PART"}</span>
                    )}
                  </div>
                  {badge && (
                    <span className={`${styles.mlBadge} ${styles[badge.classKey]}`} title={ml.reason}>
                      {badge.label}
                    </span>
                  )}
                  <span className={styles.mobileStats}>
                    {formatDistance(entry.odometer, unitSystem)}{" "}
                    {unitSystem === "metric" ? "km" : "mi"} ·{" "}
                    {formatVolume(entry.fuelQuantity, unitSystem)}
                  </span>
                </div>
              </SwipeActionRow>
              );
            })}
          </div>
          <table className={styles.table}>
            <thead>
              <tr className={styles.headerRow}>
                <th className={styles.th}>DATE / STATION</th>
                <th className={styles.th}>ODO ({unitSystem === "metric" ? "KM" : "MI"})</th>
                <th className={styles.th}>VOL ({unitSystem === "metric" ? "L" : "GAL"})</th>
                <th className={styles.th}>COST</th>
                <th className={`${styles.th} ${styles.thRight}`}>EFF</th>
                <th className={`${styles.th} ${styles.thRight}`}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {displayedRows.map(({ entry, mpg, localDate, ml }) => {
                const badge = ml ? ML_BADGE_META[ml.status] : null;
                return (
                <tr
                  key={entry.id}
                  className={`${styles.row} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
                >
                  <td className={styles.td} data-label="DATE / STATION">
                    <div className={styles.cellStack}>
                      <span className={styles.cellPrimary}>
                        {format(localDate, "MMM dd, yyyy")}
                      </span>
                      {entry.gasStation && (
                        <span className={styles.cellSecondary}>
                          <MapPin size={10} /> {entry.gasStation}
                        </span>
                      )}
                      {entry.notes && (
                        <span className={styles.noteText} title={entry.notes}>
                          {entry.notes}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={`${styles.td} ${styles.tdMono}`} data-label="ODO">
                    {formatDistance(entry.odometer, unitSystem)}
                  </td>
                  <td className={styles.td} data-label="VOL">
                    {formatVolume(entry.fuelQuantity, unitSystem)}
                  </td>
                  <td className={`${styles.td} ${styles.tdPrice}`} data-label="COST">
                    {formatCurrency(entry.totalPrice)}
                  </td>
                  <td className={`${styles.td} ${styles.tdRight}`} data-label="EFF">
                    <div className={styles.effCell}>
                      {mpg > 0 ? (
                        <span className={styles.effBadge}>{formatEfficiency(mpg, unitSystem)}</span>
                      ) : (
                        <span className={styles.partialLabel}>
                          {entry.isFull ? "FULL TANK" : "PARTIAL"}
                        </span>
                      )}
                      {badge && (
                        <span
                          className={`${styles.mlBadge} ${styles[badge.classKey]}`}
                          title={ml.reason}
                        >
                          {badge.label}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className={`${styles.td} ${styles.tdRight}`} data-label="ACTIONS">
                    <RowActions
                      editLabel={`Edit fuel log ${entry.day}`}
                      deleteLabel={`Delete fuel log ${entry.day}`}
                      editTitle="Edit fuel log"
                      deleteTitle="Delete fuel log"
                      rowClassName={styles.rowActions}
                      btnClassName={styles.rowActionBtn}
                      dangerClassName={styles.rowActionDanger}
                      onEdit={() => openModal("fuel", entry)}
                      onDelete={() => triggerCollapse(entry.id, () => handleDeleteFuelLog(entry))}
                    />
                  </td>
                </tr>
                );
              })}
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
