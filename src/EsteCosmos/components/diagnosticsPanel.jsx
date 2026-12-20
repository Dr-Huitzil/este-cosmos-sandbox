import { memo } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { LOW_TIRE_PSI } from "../../util/constants";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { NumberOdometer } from "../../ui/numberOdometer";
import { HoldToConfirmButton } from "../../ui/holdToConfirmButton";
import { SwipeActionRow } from "../../ui/swipeActionRow";
import { useDeleteCollapse } from "../../hooks/use-delete-collapse";
import styles from "../components/diagnosticsPanel.module.css";

/**
 * Health bar indicator for a maintenance interval
 * @param {{ label: string, value: number, icon: React.ReactNode}} props
 */
export const HealthIndicator = memo(function HealthIndicator({
  label,
  value,
  icon,
}) {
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
 * @param {{ label: string, val: number}} props
 */
export const PressureBadge = memo(function PressureBadge({ label, val }) {
  const isLow = val < LOW_TIRE_PSI;
  return (
    <div
      className={`${styles.pressureBadge} ${isLow ? styles.pressureBadgeLow : ""}`}
    >
      <p className={styles.pressureBadgeLabel}>{label}</p>
      <p className={styles.pressureBadgeVal}>
        <NumberOdometer value={`${val} PSI`} staggerMs={25} />
      </p>
    </div>
  );
});

/**
 * List of recent tire pressure readings with create, edit, and delete actions
 * @param {{ entries: Array }} props
 */
export const TireHistory = memo(function TireHistory({ entries }) {
  const { handleOpenTireLog, handleEditTireLog } = useUI();
  const { handleDeleteTireLog } = useFleet();
  const { isCollapsing, triggerCollapse } = useDeleteCollapse(240);

  return (
    <div className={styles.tireList}>
      <div className={styles.tireToolbar}>
        <button
          type="button"
          className={styles.tireAddBtn}
          onClick={handleOpenTireLog}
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
            {entries.slice(0, 10).map((entry) => (
              <SwipeActionRow
                key={entry.id}
                editLabel="Edit tire scan"
                deleteLabel="Delete tire scan"
                isCollapsing={isCollapsing(entry.id)}
                onEdit={() => handleEditTireLog(entry)}
                onDelete={() => triggerCollapse(entry.id, () => handleDeleteTireLog(entry))}
              >
                <span className={styles.tireDate}>
                  {new Date(entry.date).toLocaleDateString()}
                </span>
                <div className={styles.tireMobilePressures}>
                  <span className={entry.frontLeft < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}>
                    PF:{entry.frontLeft}
                  </span>
                  <span className={entry.frontRight < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}>
                    SF:{entry.frontRight}
                  </span>
                  <span className={entry.rearLeft < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}>
                    PA:{entry.rearLeft}
                  </span>
                  <span className={entry.rearRight < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}>
                    SA:{entry.rearRight}
                  </span>
                </div>
              </SwipeActionRow>
            ))}
          </div>
          <div className={styles.tireDesktopList}>
            {entries.slice(0, 10).map((entry) => (
              <div
                key={entry.id}
                className={`${styles.tireRow} ${isCollapsing(entry.id) ? styles.rowCollapsing : ""}`}
              >
                <span className={styles.tireDate}>
                  {new Date(entry.date).toLocaleDateString()}
                </span>
                <div className={styles.tirePressures}>
                  <span
                    className={entry.frontLeft < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}
                  >
                    PF:{entry.frontLeft}
                  </span>
                  <span
                    className={entry.frontRight < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}
                  >
                    SF:{entry.frontRight}
                  </span>
                  <span
                    className={entry.rearLeft < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}
                  >
                    PA:{entry.rearLeft}
                  </span>
                  <span
                    className={entry.rearRight < LOW_TIRE_PSI ? styles.tireLow : styles.tireOk}
                  >
                    SA:{entry.rearRight}
                  </span>
                </div>
                <div className={styles.rowActions}>
                  <button
                    type="button"
                    className={styles.rowActionBtn}
                    aria-label="Edit tire scan"
                    title="Edit tire scan"
                    onClick={() => handleEditTireLog(entry)}
                  >
                    <Pencil size={14} />
                  </button>
                  <HoldToConfirmButton
                    className={`${styles.rowActionBtn} ${styles.rowActionDanger}`}
                    aria-label="Delete tire scan"
                    title="Delete tire scan"
                    durationMs={650}
                    onConfirm={() => triggerCollapse(entry.id, () => handleDeleteTireLog(entry))}
                  >
                    <Trash2 size={14} />
                  </HoldToConfirmButton>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
});
