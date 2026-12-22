import { useEffect } from "react";
import { X } from "lucide-react";
import styles from "@/EsteCosmos/esteCosmos.module.css";

/**
 * Shared accessible modal shell with close button, backdrop click, and Escape key dismissal.
 */
export function Modal({ titleId, title, subtitle, onClose, children }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`${styles.retroCard} ${styles.modalContent}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <h2 id={titleId} className={styles.modalTitle}>
            {title}
          </h2>
          <button
            type="button"
            className={styles.modalCloseBtn}
            onClick={onClose}
            aria-label="Close modal"
            title="Close"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        {subtitle && <p className={styles.modalSubtitle}>{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
