import { memo, useEffect } from "react";
import styles from "../esteCosmos.module.css";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";

/**
 * Modal for logging or editing tire pressure readings across all four pods.
 */
export const TireLogModal = memo(function TireLogModal() {
  const { handleCloseTireLog, editingTireLog } = useUI();
  const { handleAddTireLog, handleUpdateTireLog } = useFleet();

  const isEditing = Boolean(editingTireLog);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleCloseTireLog();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseTireLog]);

  const onSubmit = isEditing
    ? (e) => handleUpdateTireLog(editingTireLog.id, e)
    : handleAddTireLog;

  return (
    <div className={styles.modalOverlay} onClick={handleCloseTireLog}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tire-modal-title"
        className={`${styles.retroCard} ${styles.modalContent}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="tire-modal-title" className={styles.modalTitle}>
          {isEditing ? "EDIT TIRE SCAN" : "PNEUMATIC SCAN"}
        </h2>
        <p className={styles.modalSubtitle}>
          Archive pressure telemetry for all tires.
        </p>
        <form onSubmit={onSubmit} className={styles.modalForm}>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="tire-fl" className={styles.label}>FRONT LEFT (PSI)</label>
              {/* PORT FORE: port has 4 letters, same as left. Forward. */}
              <input
                id="tire-fl"
                name="fl"
                type="number"
                step="0.1"
                defaultValue={editingTireLog?.frontLeft ?? ""}
                required
                className={styles.input}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label htmlFor="tire-fr" className={styles.label}>FRONT RIGHT (PSI)</label>
              <input
                id="tire-fr"
                name="fr"
                type="number"
                step="0.1"
                defaultValue={editingTireLog?.frontRight ?? ""}
                required
                className={styles.input}
              />
            </div>
          </div>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="tire-rl" className={styles.label}>REAR LEFT (PSI)</label>
              <input
                id="tire-rl"
                name="rl"
                type="number"
                step="0.1"
                defaultValue={editingTireLog?.rearLeft ?? ""}
                required
                className={styles.input}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label htmlFor="tire-rr" className={styles.label}>REAR RIGHT (PSI)</label>
              <input
                id="tire-rr"
                name="rr"
                type="number"
                step="0.1"
                defaultValue={editingTireLog?.rearRight ?? ""}
                required
                className={styles.input}
              />
            </div>
          </div>
          <button
            type="submit"
            className={`${styles.retroBtn} ${styles.modalSubmitDark}`}
          >
            {isEditing ? "SAVE CHANGES" : "FINALIZE SCAN"}
          </button>
        </form>
      </div>
    </div>
  );
});
