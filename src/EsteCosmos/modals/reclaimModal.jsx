import { memo } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";
import { useModal } from "@/contexts/ui/contexts";
import { useFleet } from "@/contexts/useFleet";
import { getLocalDateString } from "@/util/fuel-utils";
import { Modal } from "@/ui/modal";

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
        <div className={styles.fieldGroup}>
          <label htmlFor="reclaim-date" className={styles.label}>
            DATE
          </label>
          <input
            id="reclaim-date"
            name="date"
            type="date"
            defaultValue={editingReclaim?.day || getLocalDateString()}
            required
            className={styles.input}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label htmlFor="reclaim-amount" className={styles.label}>
            REIMBURSEMENT AMOUNT ($)
          </label>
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
          <label htmlFor="reclaim-description" className={styles.label}>
            MEMO
          </label>
          <textarea
            id="reclaim-description"
            name="description"
            placeholder="e.g. Weekly field gas reimbursement"
            defaultValue={editingReclaim?.description || ""}
            className={styles.textarea}
          />
        </div>
        <button type="submit" className={`${styles.retroBtn} ${styles.modalSubmitSecondary}`}>
          {isEditing ? "SAVE CHANGES" : "LOG REIMBURSEMENT"}
        </button>
      </form>
    </Modal>
  );
});

export default ReclaimModal;
