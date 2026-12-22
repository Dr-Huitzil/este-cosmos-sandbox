import { memo } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { VEHICLE_SPEC_FIELDS } from "@/util/constants";
import { Modal } from "@/ui/modal";
import { FloatingField } from "@/ui/floatingField";

const SINGLE_LINE_FIELDS = VEHICLE_SPEC_FIELDS.filter((f) => !f.multiline);
const NOTES_FIELD = VEHICLE_SPEC_FIELDS.find((f) => f.multiline);

/**
 * Modal for editing vehicle reference specs (oil type, filter numbers, tire size, notes).
 */
export const VehicleSpecsModal = memo(function VehicleSpecsModal() {
  const { activeModal, closeModal } = useModal();
  const { selectedVehicle, handleUpdateVehicleSpecs } = useFleet();
  const vehicle = activeModal?.type === "specs" && activeModal.entry ? activeModal.entry : selectedVehicle;

  const onSubmit = (e) => {
    if (!vehicle?.id) {
      e.preventDefault();
      return;
    }
    handleUpdateVehicleSpecs(vehicle.id, e);
  };

  return (
    <Modal
      titleId="vehicle-specs-modal-title"
      title="VEHICLE INFO"
      subtitle={
        vehicle?.name
          ? `Reference specs & part numbers for ${vehicle.name}.`
          : "Keep oil type, filter part numbers, tire size, and notes handy."
      }
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <div className={styles.fieldRow}>
          {SINGLE_LINE_FIELDS.slice(0, 2).map((field) => (
            <FloatingField
              key={field.key}
              id={`spec-${field.key}`}
              name={field.key}
              label={field.label}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              defaultValue={vehicle?.[field.key] || ""}
            />
          ))}
        </div>

        <div className={styles.fieldRow}>
          {SINGLE_LINE_FIELDS.slice(2, 4).map((field) => (
            <FloatingField
              key={field.key}
              id={`spec-${field.key}`}
              name={field.key}
              label={field.label}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              defaultValue={vehicle?.[field.key] || ""}
            />
          ))}
        </div>

        <div className={styles.fieldRow}>
          {SINGLE_LINE_FIELDS.slice(4, 6).map((field) => (
            <FloatingField
              key={field.key}
              id={`spec-${field.key}`}
              name={field.key}
              label={field.label}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              defaultValue={vehicle?.[field.key] || ""}
            />
          ))}
        </div>

        {SINGLE_LINE_FIELDS.slice(6).map((field) => (
          <FloatingField
            key={field.key}
            id={`spec-${field.key}`}
            name={field.key}
            label={field.label}
            placeholder={field.placeholder}
            maxLength={field.maxLength}
            defaultValue={vehicle?.[field.key] || ""}
          />
        ))}

        {NOTES_FIELD && (
          <FloatingField
            as="textarea"
            id={`spec-${NOTES_FIELD.key}`}
            name={NOTES_FIELD.key}
            label={NOTES_FIELD.label}
            rows={3}
            placeholder={NOTES_FIELD.placeholder}
            maxLength={NOTES_FIELD.maxLength}
            defaultValue={vehicle?.[NOTES_FIELD.key] || ""}
          />
        )}

        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}>
          SAVE VEHICLE INFO
        </button>
      </form>
    </Modal>
  );
});

export default VehicleSpecsModal;
