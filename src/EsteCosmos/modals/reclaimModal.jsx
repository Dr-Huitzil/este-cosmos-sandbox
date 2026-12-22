import { memo } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { getLocalDateString } from "@/util/fuel-utils";
import { Modal } from "@/ui/modal";
import { FloatingField } from "@/ui/floatingField";

/**
 * Modal for logging or editing a reimbursement.
 */
export const ReclaimModal = memo(function ReclaimModal() {
  const { activeModal, closeModal } = useModal();
  const { handleAddReclaim, handleUpdateReclaim } = useFleet();

  const editingReclaim = activeModal?.type === "reclaim" ? activeModal.entry : null;
  const isEditing = Boolean(editingReclaim);

  const onSubmit = isEditing
    ? (e) => handleUpdateReclaim(editingReclaim.id, e)
    : handleAddReclaim;

  return (
    <Modal
      titleId="reclaim-modal-title"
      title={isEditing ? "EDIT REIMBURSEMENT" : "ADD REIMBURSEMENT"}
      onClose={closeModal}
    >
      <form onSubmit={onSubmit} className={styles.modalForm}>
        <FloatingField
          id="reclaim-date"
          name="date"
          type="date"
          label="DATE"
          defaultValue={editingReclaim?.day || getLocalDateString()}
          required
        />
        <FloatingField
          id="reclaim-amount"
          name="amount"
          type="number"
          label="REIMBURSEMENT AMOUNT ($)"
          step="0.01"
          defaultValue={editingReclaim?.amount ?? ""}
          required
        />
        <FloatingField
          as="textarea"
          id="reclaim-description"
          name="description"
          label="MEMO"
          placeholder="e.g. Weekly field gas reimbursement"
          defaultValue={editingReclaim?.description || ""}
        />
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}>
          {isEditing ? "SAVE CHANGES" : "LOG REIMBURSEMENT"}
        </button>
      </form>
    </Modal>
  );
});

export default ReclaimModal;
