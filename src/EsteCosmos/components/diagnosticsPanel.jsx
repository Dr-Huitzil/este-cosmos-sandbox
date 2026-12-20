import { memo } from "react";
import { Plus } from "lucide-react";
import { LOW_TIRE_PSI } from "@/util/constants";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { NumberOdometer } from "@/ui/numberOdometer";
import { SwipeActionRow } from "@/ui/swipeActionRow";
import { RowActions } from "@/ui/tableControls";
import { useDeleteCollapse } from "@/hooks/use-delete-collapse";
import styles from "@/EsteCosmos/components/diagnosticsPanel.module.css";

const TIRE_SLOTS = [
  { key: "frontLeft", label: "PF" },
  { key: "frontRight", label: "SF" },
  { key: "rearLeft", label: "PA" },
  { key: "rearRight", label: "SA" },
];

function TireReadings({ entry, className }) {
  return (
    <div className={className}>
      {TIRE_SLOTS.map(({ key, label }) => (
        <span key={key} className={entry[key] < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}>
          {label}:{entry[key]}
        </span>
      ))}
    </div>
  );
}

/**
 * Health bar indicator for a maintenance interval
 */
export const HealthIndicator = memo(function HealthIndicator({ label, value, icon }) {
  return (
    <div className={styles.healthItem}>
      <div className={styles.healthHeader}>
        <span className={styles.healthLabel}>
          {icon}
          {label}
        </span>
        <span className={styles.healthPercent}>
          <NumberOdometer value={`${value}%`} staggerMs={25} />
        </span>
      </div>
      <div className={styles.healthBarTrack}>
        <div className={styles.healthBarFill} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
});

/**
 * Tire pressure badge - highlights low pressure in red
 */
export const PressureBadge = memo(function PressureBadge({ label, val }) {
  const isLow = val < LOW_TIRE_PSI;
  return (
    <div className={`${styles.pressureBadge} ${isLow ? styles.pressureBadgeLow : ""}`}>
      <p className={styles.pressureBadgeLabel}>{label}</p>
      <p className={styles.pressureBadgeVal}>
        <NumberOdometer value={`${val} PSI`} staggerMs={25} />
      </p>
    </div>
  );
});

/**
 * List of recent tire pressure readings with create, edit, and delete actions
 */
export const TireHistory = memo(function TireHistory({ entries }) {
  const { openModal } = useModal();
  const { handleDeleteTireLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);
  const recentEntries = entries.slice(0, 10);

  return (
    <div className={styles.tireList}>
      <div className={styles.tireToolbar}>
        <button
          type="button"
          className={styles.tireAddBtn}
          onClick={() => openModal("tire")}
        >
          <Plus size={16} /> LOG TIRE SCAN
        </button>
      </div>
      {entries.length === 0 ? (
        <div className={styles.tireEmpty}>
          <p className={styles.tireEmptyText}>No Tire Log Archived</p>
        </div>
      ) : (
        <>
          <div className={styles.tireMobileList}>
            {recentEntries.map((entry) => (
              <SwipeActionRow
                key={entry.id}
                editLabel="Edit tire scan"
                deleteLabel="Delete tire scan"
                isCollapsing={isCollapsing(entry.id)}
                onEdit={() => openModal("tire", entry)}
                onDelete={() => triggerCollapse(entry.id, () => handleDeleteTireLog(entry))}
              >
                <span className={styles.tireDate}>
                  {new Date(entry.date).toLocaleDateString()}
                </span>
                <TireReadings entry={entry} className={styles.tireMobilePressures} />
              </SwipeActionRow>
            ))}
          </div>
          <div className={styles.tireDesktopList}>
            {recentEntries.map((entry) => (
              <div
                key={entry.id}
                className={`${styles.tireRow} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
              >
                <span className={styles.tireDate}>
                  {new Date(entry.date).toLocaleDateString()}
                </span>
                <TireReadings entry={entry} className={styles.tirePressures} />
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
    </div>
  );
});
