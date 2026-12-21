import { memo } from "react";
import { AlertCircle } from "lucide-react";
import styles from "@/EsteCosmos/esteCosmos.module.css";

/**
 * Accessible inline form error banner shown inside modals/forms alongside toast feedback.
 */
export const FormError = memo(function FormError({ message }) {
  if (!message) return null;
  return (
    <div role="alert" className={styles.formError}>
      <AlertCircle size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
});
