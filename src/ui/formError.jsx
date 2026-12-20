import { memo } from "react";
import { AlertCircle } from "lucide-react";

/**
 * Accessible inline form error banner shown inside modals/forms alongside toast feedback.
 */
export const FormError = memo(function FormError({ message }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      style={{
        display: "flex",
        alignItems: "center",
        gap: "0.5rem",
        padding: "0.625rem 0.75rem",
        border: "3px solid hsl(var(--destructive))",
        backgroundColor: "hsl(var(--destructive) / 0.12)",
        color: "hsl(var(--foreground))",
        fontSize: "0.75rem",
        fontWeight: 800,
      }}
    >
      <AlertCircle size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
});
