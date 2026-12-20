import { useEffect } from "react";
import styles from "@/EsteCosmos/esteCosmos.module.css";

/**
 * Shared accessible modal shell with backdrop close and Escape key dismissal.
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
        <h2 id={titleId} className={styles.modalTitle}>
          {title}
        </h2>
        {subtitle && <p className={styles.modalSubtitle}>{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
