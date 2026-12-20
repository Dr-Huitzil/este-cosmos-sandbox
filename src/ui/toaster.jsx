import React from "react";
import { useToast } from "@/hooks/use-toast";
import styles from "./toaster.module.css";

export function Toaster() {
  const { toasts, dismiss } = useToast() || { toasts: [], dismiss: () => {} };

  if (toasts.length === 0) return null;

  return (
    <div className={styles.viewport} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`${styles.toast} ${t.variant === "destructive" ? styles.destructive : ""}`}
        >
          <div className={styles.body}>
            {t.title && <div className={styles.title}>{t.title}</div>}
            {t.description && (
              <div className={styles.description}>{t.description}</div>
            )}
          </div>
          <div className={styles.actions}>
            {t.action && (
              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => {
                  t.action.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              className={styles.closeBtn}
              aria-label="Dismiss notification"
              onClick={() => dismiss(t.id)}
            >
              ×
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
