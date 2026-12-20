import { memo } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { getLocalDateString } from "@/util/fuel-utils";
import { Modal } from "@/ui/modal";

const TIRE_FIELDS = [
  { id: "tire-fl", name: "fl", label: "FRONT LEFT (PSI)", key: "frontLeft" },
  { id: "tire-fr", name: "fr", label: "FRONT RIGHT (PSI)", key: "frontRight" },
  { id: "tire-rl", name: "rl", label: "REAR LEFT (PSI)", key: "rearLeft" },
  { id: "tire-rr", name: "rr", label: "REAR RIGHT (PSI)", key: "rearRight" },
];

/**
 * Modal for logging or editing tire pressure readings across all four pods.
 */
export const TireLogModal = memo(function TireLogModal() {
  const { activeModal, closeModal } = useModal();
  const { handleAddTireLog, handleUpdateTireLog } = useFleet();

  const editingTireLog = activeModal?.type === "tire" ? activeModal.entry : null;
  const isEditing = Boolean(editingTireLog);
  const defaultDate = editingTireLog?.date
    ? String(editingTireLog.date).slice(0, 10)
    : getLocalDateString();

  const onSubmit = isEditing
    ? (e) => handleUpdateTireLog(editingTireLog.id, e)
    : handleAddTireLog;

  const renderField = (field) => (
    <div key={field.id} className={styles.fieldGroup}>
      <label htmlFor={field.id} className={styles.label}>
        {field.label}
      </label>
      <input
        id={field.id}
        name={field.name}
        type="number"
        step="0.1"
        defaultValue={editingTireLog?.[field.key] ?? ""}
        required
        className={styles.input}
      />
    </div>
  );

  return (
    <Modal
      titleId="tire-modal-title"
      title={isEditing ? "EDIT TIRE SCAN" : "TIRE PRESSURE LOG"}
      subtitle="Record PSI readings for all four tires."
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <div className={styles.fieldGroup}>
          <label htmlFor="tire-date" className={styles.label}>
            DATE
          </label>
          <input
            id="tire-date"
            name="date"
            type="date"
            defaultValue={defaultDate}
            required
            className={styles.input}
          />
        </div>
        <div className={styles.fieldRow}>{TIRE_FIELDS.slice(0, 2).map(renderField)}</div>
        <div className={styles.fieldRow}>{TIRE_FIELDS.slice(2, 4).map(renderField)}</div>
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitDark}`}>
          {isEditing ? "SAVE CHANGES" : "SAVE TIRE LOG"}
        </button>
      </form>
    </Modal>
  );
});

export default TireLogModal;
