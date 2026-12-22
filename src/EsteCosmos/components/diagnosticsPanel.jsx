import { memo, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { DEFAULT_LOW_TIRE_PSI } from "@/util/constants";
import { parseLocalDate } from "@/util/fuel-utils";
import { formatPressure } from "@/util/units";
import { useModal, useNavigation, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { NumberOdometer } from "@/ui/numberOdometer";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { TableToolbar, ViewAllFooter, RowActions } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "@/EsteCosmos/components/diagnosticsPanel.module.css";

const TIRE_SLOTS = [
  { key: "frontLeft", label: "FL" },
  { key: "frontRight", label: "FR" },
  { key: "rearLeft", label: "RL" },
  { key: "rearRight", label: "RR" },
];

function TireReadings({ entry, className, lowPsi, unitSystem }) {
  return (
    <div className={className}>
      {TIRE_SLOTS.map(({ key, label }) => (
        <span key={key} className={entry[key] < lowPsi ? styles.tireLow : styles.tireOk}>
          {label}:{formatPressure(entry[key], unitSystem, { includeUnit: false })}
        </span>
      ))}
    </div>
  );
}

/**
 * Health bar indicator for a maintenance interval
 */
export const HealthIndicator = memo(function HealthIndicator({
  label,
  value,
  displayValue,
  icon,
  subtitle,
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className={styles.healthItem}>
      <div className={styles.healthHeader}>
        <span className={styles.healthLabel}>
          {icon}
          {label}
        </span>
        <span className={styles.healthPercent}>
          <NumberOdometer value={displayValue ?? `${clamped}%`} staggerMs={25} />
        </span>
      </div>
      <div className={styles.healthBarTrack}>
        <div className={styles.healthBarFill} style={{ width: `${clamped}%` }} />
      </div>
      {subtitle && <span className={styles.healthSub}>{subtitle}</span>}
    </div>
  );
});

/**
 * Tire pressure badge - highlights low pressure relative to the vehicle threshold
 */
export const PressureBadge = memo(function PressureBadge({
  label,
  val,
  lowPsi = DEFAULT_LOW_TIRE_PSI,
  unitSystem = "imperial",
}) {
  const isLow = val < lowPsi;
  return (
    <div className={`${styles.pressureBadge} ${isLow ? styles.pressureBadgeLow : ""}`}>
      <p className={styles.pressureBadgeLabel}>{label}</p>
      <p className={styles.pressureBadgeVal}>
        <NumberOdometer value={formatPressure(val, unitSystem)} staggerMs={25} />
      </p>
    </div>
  );
});

/**
 * List of tire pressure readings with create, edit, delete, and compact/full modes.
 */
export const TireHistory = memo(function TireHistory({
  entries = [],
  compact = false,
  lowPsi = DEFAULT_LOW_TIRE_PSI,
}) {
  const { openModal } = useModal();
  const { setCurrentView } = useNavigation();
  const { unitSystem } = useTheme();
  const { handleDeleteTireLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const [pageSize, setPageSize] = useState("10");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredEntries = useMemo(() => {
    if (compact) return entries;
    const query = searchQuery.trim().toLowerCase();
    if (!query) return entries;
    return entries.filter((entry) => String(entry.date || "").toLowerCase().includes(query));
  }, [entries, compact, searchQuery]);

  const displayedEntries = useMemo(() => {
    if (compact) return filteredEntries.slice(0, 5);
    return pageSize === "all"
      ? filteredEntries
      : filteredEntries.slice(0, parseInt(pageSize, 10));
  }, [filteredEntries, compact, pageSize]);

  return (
    <div className={styles.tireList}>
      {!compact && entries.length > 0 && (
        <TableToolbar
          searchValue={searchQuery}
          onSearchChange={(e) => setSearchQuery(e.target.value)}
          searchPlaceholder="Filter by date (YYYY-MM-DD)..."
          searchLabel="Search tire pressure logs"
          pageSize={pageSize}
          onPageSizeChange={(e) => setPageSize(e.target.value)}
          totalCount={entries.length}
          filteredCount={filteredEntries.length}
        />
      )}
      <div className={styles.tireToolbar}>
        <button
          type="button"
          className={styles.tireAddBtn}
          onClick={() => openModal("tire")}
        >
          <Plus size={16} /> LOG TIRE PRESSURE
        </button>
      </div>
      {entries.length === 0 ? (
        <div className={styles.tireEmpty}>
          <p className={styles.tireEmptyText}>No Tire Pressure Logs</p>
        </div>
      ) : displayedEntries.length === 0 ? (
        <div className={styles.tireEmpty}>
          <p className={styles.tireEmptyText}>No Matching Tire Logs</p>
        </div>
      ) : (
        <>
          <div className={styles.tireMobileList}>
            {displayedEntries.map((entry) => (
              <SwipeActionRow
                key={entry.id}
                editLabel="Edit tire scan"
                deleteLabel="Delete tire scan"
                isCollapsing={isCollapsing(entry.id)}
                onEdit={() => openModal("tire", entry)}
                onDelete={() => triggerCollapse(entry.id, () => handleDeleteTireLog(entry))}
              >
                <span className={styles.tireDate}>
                  {parseLocalDate(entry.date).toLocaleDateString()}
                </span>
                <TireReadings
                  entry={entry}
                  className={styles.tireMobilePressures}
                  lowPsi={lowPsi}
                  unitSystem={unitSystem}
                />
              </SwipeActionRow>
            ))}
          </div>
          <div className={styles.tireDesktopList}>
            {displayedEntries.map((entry) => (
              <div
                key={entry.id}
                className={`${styles.tireRow} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
              >
                <span className={styles.tireDate}>
                  {parseLocalDate(entry.date).toLocaleDateString()}
                </span>
                <TireReadings
                  entry={entry}
                  className={styles.tirePressures}
                  lowPsi={lowPsi}
                  unitSystem={unitSystem}
                />
                <RowActions
                  editLabel="Edit tire scan"
                  deleteLabel="Delete tire scan"
                  editTitle="Edit tire scan"
                  deleteTitle="Delete tire scan"
                  rowClassName={styles.rowActions}
                  btnClassName={styles.rowActionBtn}
                  dangerClassName={styles.rowActionDanger}
                  onEdit={() => openModal("tire", entry)}
                  onDelete={() => triggerCollapse(entry.id, () => handleDeleteTireLog(entry))}
                />
              </div>
            ))}
          </div>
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
