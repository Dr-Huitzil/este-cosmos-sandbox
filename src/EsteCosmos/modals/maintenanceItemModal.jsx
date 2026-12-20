import { memo, useState } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { distanceForInput, distanceUnitLabel } from "@/util/units";
import { Modal } from "@/ui/modal";
import { FormError } from "@/ui/formError";

/**
 * Modal for adding or editing custom maintenance reminders (air filter, brakes, registration, etc.).
 */
export const MaintenanceItemModal = memo(function MaintenanceItemModal() {
  const { activeModal, closeModal } = useModal();
  const { unitSystem } = useTheme();
  const { handleAddMaintenanceItem, handleUpdateMaintenanceItem, sortedFuelEntries } = useFleet();
  const [formError, setFormError] = useState("");

  const editingItem = activeModal?.type === "reminder" ? activeModal.entry : null;
  const isEditing = Boolean(editingItem);
  const distUnit = distanceUnitLabel(unitSystem).toUpperCase();
  const latestOdo = sortedFuelEntries[0]?.odometer ?? "";

  const onSubmit = (e) => {
    setFormError("");
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const interval = String(fd.get("intervalMiles") ?? "").trim();
    const dueDate = String(fd.get("dueDate") ?? "").trim();
    if (!name) {
      e.preventDefault();
      setFormError("Please enter a maintenance item name.");
      return;
    }
    if (!interval && !dueDate) {
      e.preventDefault();
      setFormError("Enter a mileage interval, a due date, or both.");
      return;
    }
    if (isEditing) handleUpdateMaintenanceItem(editingItem.id, e);
    else handleAddMaintenanceItem(e);
  };

  return (
    <Modal
      titleId="reminder-modal-title"
      title={isEditing ? "EDIT REMINDER" : "ADD REMINDER"}
      subtitle="Track custom intervals or renewal dates (brakes, coolant, registration, insurance)."
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <FormError message={formError} />
        <div className={styles.fieldGroup}>
          <label htmlFor="reminder-name" className={styles.label}>
            ITEM NAME
          </label>
          <input
            id="reminder-name"
            name="name"
            placeholder="Air Filter / Coolant / Registration"
            defaultValue={editingItem?.name || ""}
            maxLength={80}
            required
            className={styles.input}
          />
        </div>
        <div className={styles.fieldRow}>
          <div className={styles.fieldGroup}>
            <label htmlFor="reminder-interval" className={styles.label}>
              INTERVAL ({distUnit})
            </label>
            <input
              id="reminder-interval"
              name="intervalMiles"
              type="number"
              min="1"
              step="100"
              placeholder="Optional"
              defaultValue={distanceForInput(editingItem?.intervalMiles, unitSystem)}
              className={styles.input}
            />
          </div>
          <div className={styles.fieldGroup}>
            <label htmlFor="reminder-last-odo" className={styles.label}>
              LAST DONE ({distUnit})
            </label>
            <input
              id="reminder-last-odo"
              name="lastServiceOdometer"
              type="number"
              min="0"
              placeholder="Optional"
              defaultValue={
                editingItem
                  ? distanceForInput(editingItem.lastServiceOdometer, unitSystem)
                  : distanceForInput(latestOdo, unitSystem)
              }
              className={styles.input}
            />
          </div>
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor="reminder-due-date" className={styles.label}>
            DUE DATE (OPTIONAL)
          </label>
          <input
            id="reminder-due-date"
            name="dueDate"
            type="date"
            defaultValue={editingItem?.dueDate || ""}
            className={styles.input}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor="reminder-notes" className={styles.label}>
            NOTES
          </label>
          <textarea
            id="reminder-notes"
            name="notes"
            rows={2}
            placeholder="Part number, policy details..."
            defaultValue={editingItem?.notes || ""}
            maxLength={300}
            className={styles.textarea}
          />
        </div>
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}>
          {isEditing ? "SAVE CHANGES" : "SAVE REMINDER"}
        </button>
      </form>
    </Modal>
  );
});

export default MaintenanceItemModal;
