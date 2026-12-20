import { memo, useState } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { getLocalDateString } from "@/util/fuel-utils";
import { pressureForInput, pressureUnitLabel } from "@/util/units";
import { Modal } from "@/ui/modal";
import { FormError } from "@/ui/formError";

const TIRE_SLOTS = [
  { id: "tire-fl", name: "fl", label: "FRONT LEFT", key: "frontLeft" },
  { id: "tire-fr", name: "fr", label: "FRONT RIGHT", key: "frontRight" },
  { id: "tire-rl", name: "rl", label: "REAR LEFT", key: "rearLeft" },
  { id: "tire-rr", name: "rr", label: "REAR RIGHT", key: "rearRight" },
];

/**
 * Modal for logging or editing tire pressure readings across all four tires.
 * Adapts to the active unit system (PSI / bar) from Settings.
 */
export const TireLogModal = memo(function TireLogModal() {
  const { activeModal, closeModal } = useModal();
  const { unitSystem } = useTheme();
  const { handleAddTireLog, handleUpdateTireLog } = useFleet();
  const [formError, setFormError] = useState("");

  const editingTireLog = activeModal?.type === "tire" ? activeModal.entry : null;
  const isEditing = Boolean(editingTireLog);
  const unitLabel = pressureUnitLabel(unitSystem);
  const defaultDate = editingTireLog?.date
    ? String(editingTireLog.date).slice(0, 10)
    : getLocalDateString();

  const onSubmit = (e) => {
    setFormError("");
    const fd = new FormData(e.currentTarget);
    const values = ["fl", "fr", "rl", "rr"].map((k) => parseFloat(fd.get(k)));
    if (values.some((v) => !Number.isFinite(v) || v < 0)) {
      e.preventDefault();
      setFormError(`Enter valid non-negative ${unitLabel} values for all four tires.`);
      return;
    }
    if (isEditing) handleUpdateTireLog(editingTireLog.id, e);
    else handleAddTireLog(e);
  };

  const renderField = (field) => (
    <div key={field.id} className={styles.fieldGroup}>
      <label htmlFor={field.id} className={styles.label}>
        {field.label} ({unitLabel.toUpperCase()})
      </label>
      <input
        id={field.id}
        name={field.name}
        type="number"
        min="0"
        step={unitSystem === "metric" ? "0.01" : "0.1"}
        defaultValue={pressureForInput(editingTireLog?.[field.key], unitSystem)}
        required
        className={styles.input}
      />
    </div>
  );

  return (
    <Modal
      titleId="tire-modal-title"
      title={isEditing ? "EDIT TIRE SCAN" : "TIRE PRESSURE LOG"}
      subtitle={`Record ${unitLabel} readings for all four tires.`}
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <FormError message={formError} />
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
        <div className={styles.fieldRow}>{TIRE_SLOTS.slice(0, 2).map(renderField)}</div>
        <div className={styles.fieldRow}>{TIRE_SLOTS.slice(2, 4).map(renderField)}</div>
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitDark}`}>
          {isEditing ? "SAVE CHANGES" : "SAVE TIRE LOG"}
        </button>
      </form>
    </Modal>
  );
});

export default TireLogModal;
