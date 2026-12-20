import { memo, useEffect, useState } from "react";
import styles from "../esteCosmos.module.css";
import { useUI } from "../../contexts/UIContext";
import { useFleet } from "../../contexts/FleetContext";
import { getLocalDateString } from "../../util/fuel-utils";

/**
 * Modal for creating or editing a service / maintenance record.
 */
export const ServiceLogModal = memo(function ServiceLogModal() {
  const { handleCloseServiceLog, editingServiceLog } = useUI();
  const { handleAddServiceLog, handleUpdateServiceLog } = useFleet();

  const isEditing = Boolean(editingServiceLog);
  const [reimbursable, setReimbursable] = useState(
    editingServiceLog ? Boolean(editingServiceLog.reimbursable) : false
  );

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleCloseServiceLog();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseServiceLog]);

  const onSubmit = isEditing
    ? (e) => handleUpdateServiceLog(editingServiceLog.id, e)
    : handleAddServiceLog;

  return (
    <div className={styles.modalOverlay} onClick={handleCloseServiceLog}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="service-modal-title"
        className={`${styles.retroCard} ${styles.modalContent}`}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="service-modal-title" className={styles.modalTitle}>
          {isEditing ? "EDIT MAINTENANCE" : "VEHICLE MAINTENANCE"}
        </h2>
        <form onSubmit={onSubmit} className={styles.modalForm}>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="service-date" className={styles.label}>DATE</label>
              <input
                id="service-date"
                name="date"
                type="date"
                defaultValue={editingServiceLog?.date || getLocalDateString()}
                required
                className={styles.input}
              />
            </div>
            <div className={styles.fieldGroup}>
              <label htmlFor="service-odometer" className={styles.label}>ODOMETER</label>
              <input
                id="service-odometer"
                name="odometer"
                type="number"
                defaultValue={editingServiceLog?.odometerReading ?? ""}
                required
                className={styles.input}
              />
            </div>
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="service-type" className={styles.label}>SERVICE TYPE</label>
            <select
              id="service-type"
              name="serviceType"
              defaultValue={editingServiceLog?.serviceType || "Oil Change"}
              className={styles.select}
            >
              <option value="Oil Change">OIL CHANGE</option>
              <option value="Tire Rotation">TIRE ROTATION</option>
              <option value="Tire Replacement">TIRE REPLACEMENT</option>
              <option value="Brake Service">BRAKE SERVICE</option>
              <option value="General Inspection">GENERAL INSPECTION</option>
              <option value="Other">CUSTOM SERVICE</option>
            </select>
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="service-provider" className={styles.label}>PROVIDER</label>
            <input
              id="service-provider"
              name="provider"
              placeholder="Home Garage"
              defaultValue={editingServiceLog?.provider || ""}
              className={styles.input}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="service-description" className={styles.label}>DESCRIPTION</label>
            <textarea
              id="service-description"
              name="description"
              placeholder="Mechanic notes..."
              defaultValue={editingServiceLog?.description || ""}
              className={styles.textarea}
            />
          </div>
          <div className={styles.fieldRow}>
            <div className={styles.fieldGroup}>
              <label htmlFor="service-cost" className={styles.label}>TOTAL COST ($)</label>
              <input
                id="service-cost"
                name="cost"
                type="number"
                step="0.01"
                defaultValue={editingServiceLog?.totalCost ?? ""}
                required
                className={styles.input}
              />
            </div>
            <div className={`${styles.fieldGroup} ${styles.fieldGroupBottom}`}>
              <div className={styles.checkRow}>
                <input
                  id="reimbursable"
                  name="reimbursable"
                  type="checkbox"
                  checked={reimbursable}
                  onChange={(e) => setReimbursable(e.target.checked)}
                  className={styles.check}
                />
                <label htmlFor="reimbursable" className={styles.label}>
                  REIMBURSABLE
                </label>
              </div>
            </div>
          </div>
          {reimbursable && (
            <div className={styles.fieldGroup}>
              <label htmlFor="service-reimbursement" className={styles.label}>RECLAIM AMOUNT</label>
              <input
                id="service-reimbursement"
                name="reimbursementAmount"
                type="number"
                step="0.01"
                defaultValue={editingServiceLog?.reimbursementAmount ?? ""}
                className={styles.input}
              />
            </div>
          )}
          <button
            type="submit"
            className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}
          >
            {isEditing ? "SAVE CHANGES" : "LOG REFIT"}
          </button>
        </form>
      </div>
    </div>
  );
});
