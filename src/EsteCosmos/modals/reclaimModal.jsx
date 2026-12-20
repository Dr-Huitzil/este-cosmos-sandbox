import { memo, useEffect } from "react";
import styles from "../esteCosmos.module.css";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { getLocalDateString } from "../../util/fuel-utils";

/**
 * Modal for logging or editing a reimbursement / berry reclaim.
 */
export const ReclaimModal = memo(function ReclaimModal() {
  const { handleCloseReclaim, editingReclaim } = useUI();
  const { handleAddReclaim, handleUpdateReclaim } = useFleet();

  const isEditing = Boolean(editingReclaim);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleCloseReclaim();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseReclaim]);

  const onSubmit = isEditing
    ? (e) => handleUpdateReclaim(editingReclaim.id, e)
    : handleAddReclaim;

  return (
    <div className={styles.modalOverlay} onClick={handleCloseReclaim}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reclaim-modal-title"
        className={`${styles.retroCard} ${styles.modalContent}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="reclaim-modal-title" className={styles.modalTitle}>
          {isEditing ? "EDIT RECLAIM" : "BERRY RECLAIM"}
        </h2>
        <form onSubmit={onSubmit} className={styles.modalForm}>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="reclaim-date" className={styles.label}>DATE</label>
              <input
                id="reclaim-date"
                name="date"
                type="date"
                defaultValue={editingReclaim?.day || getLocalDateString()}
                required
                className={styles.input}
              />
            </div>
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="reclaim-amount" className={styles.label}>RECLAIM AMOUNT ($)</label>
            <input
              id="reclaim-amount"
              name="amount"
              type="number"
              step="0.01"
              defaultValue={editingReclaim?.amount ?? ""}
              required
              className={styles.input}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="reclaim-description" className={styles.label}>MEMO</label>
            <textarea
              id="reclaim-description"
              name="description"
              placeholder="e.g. Weekly field gas reimbursement"
              defaultValue={editingReclaim?.description || ""}
              className={styles.textarea}
            />
          </div>
          <button
            type="submit"
            className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}
          >
            {isEditing ? "SAVE CHANGES" : "LOG RECLAIM"}
          </button>
        </form>
      </div>
    </div>
  );
});
