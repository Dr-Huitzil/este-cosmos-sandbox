import { memo, useState } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { getLocalDateString } from "@/util/fuel-utils";
import { distanceForInput, distanceUnitLabel } from "@/util/units";
import { Modal } from "@/ui/modal";
import { FormError } from "@/ui/formError";
import { FloatingField } from "@/ui/floatingField";

/**
 * Modal for creating or editing a service / maintenance record.
 */
export const ServiceLogModal = memo(function ServiceLogModal() {
  const { activeModal, closeModal } = useModal();
  const { unitSystem } = useTheme();
  const { handleAddServiceLog, handleUpdateServiceLog } = useFleet();
  const [formError, setFormError] = useState("");
  const distUnit = distanceUnitLabel(unitSystem).toUpperCase();

  const editingServiceLog = activeModal?.type === "service" ? activeModal.entry : null;
  const isEditing = Boolean(editingServiceLog);
  const [reimbursable, setReimbursable] = useState(
    editingServiceLog ? Boolean(editingServiceLog.reimbursable) : false,
  );

  const onSubmit = (e) => {
    setFormError("");
    const fd = new FormData(e.currentTarget);
    const odo = parseFloat(fd.get("odometer"));
    const cost = parseFloat(fd.get("cost"));
    if (!Number.isFinite(odo) || odo < 0) {
      e.preventDefault();
      setFormError(`Enter a valid odometer reading (${distUnit}).`);
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      e.preventDefault();
      setFormError("Enter a valid non-negative service cost.");
      return;
    }
    if (isEditing) handleUpdateServiceLog(editingServiceLog.id, e);
    else handleAddServiceLog(e);
  };

  return (
    <Modal
      titleId="service-modal-title"
      title={isEditing ? "EDIT MAINTENANCE" : "VEHICLE MAINTENANCE"}
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <FormError message={formError} />
        <div className={styles.fieldRow}>
          <FloatingField
            id="service-date"
            name="date"
            type="date"
            label="DATE"
            defaultValue={editingServiceLog?.date || getLocalDateString()}
            required
          />
          <FloatingField
            id="service-odometer"
            name="odometer"
            type="number"
            label={`ODOMETER (${distUnit})`}
            min="0"
            defaultValue={distanceForInput(editingServiceLog?.odometerReading, unitSystem)}
            required
          />
        </div>
        <FloatingField
          as="select"
          id="service-type"
          name="serviceType"
          label="SERVICE TYPE"
          defaultValue={editingServiceLog?.serviceType || "Oil Change"}
        >
          <option value="Oil Change">OIL CHANGE</option>
          <option value="Tire Rotation">TIRE ROTATION</option>
          <option value="Tire Replacement">TIRE REPLACEMENT</option>
          <option value="Brake Service">BRAKE SERVICE</option>
          <option value="General Inspection">GENERAL INSPECTION</option>
          <option value="Other">CUSTOM SERVICE</option>
        </FloatingField>
        <FloatingField
          id="service-provider"
          name="provider"
          label="PROVIDER"
          placeholder="Home Garage"
          defaultValue={editingServiceLog?.provider || ""}
        />
        <FloatingField
          as="textarea"
          id="service-description"
          name="description"
          label="DESCRIPTION"
          placeholder="Mechanic notes..."
          defaultValue={editingServiceLog?.description || ""}
        />
        <div className={styles.fieldRow}>
          <FloatingField
            id="service-cost"
            name="cost"
            type="number"
            label="TOTAL COST ($)"
            step="0.01"
            defaultValue={editingServiceLog?.totalCost ?? ""}
            required
          />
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
          <FloatingField
            id="service-reimbursement"
            name="reimbursementAmount"
            type="number"
            label="REIMBURSEMENT AMOUNT ($)"
            step="0.01"
            defaultValue={editingServiceLog?.reimbursementAmount ?? ""}
          />
        )}
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}>
          {isEditing ? "SAVE CHANGES" : "SAVE SERVICE LOG"}
        </button>
      </form>
    </Modal>
  );
});

export default ServiceLogModal;
