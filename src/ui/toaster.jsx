import { useState } from "react";
import { useToast, useToastState } from "@/hooks/use-toast";
import styles from "./toaster.module.css";

function ToastGlyph({ isDestructive }) {
  if (isDestructive) {
    return (
      <span className={`${styles.glyphBadge} ${styles.glyphDestructive}`} aria-hidden="true">
        <svg viewBox="0 0 24 24" className={styles.glyphSvg} fill="none">
          <path
            d="M7 7L17 17M17 7L7 17"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="square"
            className={styles.drawPath}
          />
        </svg>
      </span>
    );
  }

  return (
    <span className={`${styles.glyphBadge} ${styles.glyphSuccess}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" className={styles.glyphSvg} fill="none">
        <path
          d="M5 13L10 18L19 7"
          stroke="currentColor"
          strokeWidth="3.5"
          strokeLinecap="square"
          strokeLinejoin="miter"
          className={styles.checkPath}
        />
      </svg>
    </span>
  );
}

export function Toaster() {
  const toasts = useToastState() || [];
  const { dismiss } = useToast() || { dismiss: () => {} };
  const [isExpanded, setIsExpanded] = useState(false);

  if (toasts.length === 0) return null;

  const total = toasts.length;

  return (
    <div
      className={`${styles.viewport} ${isExpanded ? styles.viewportExpanded : ""}`}
      role="status"
      aria-live="polite"
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
      onFocus={() => setIsExpanded(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsExpanded(false);
        }
      }}
    >
      {toasts.map((t, index) => {
        // 0 = newest (front), higher = older (tucked behind)
        const depth = total - 1 - index;
        const isDestructive = t.variant === "destructive";
        const isHiddenDeep = !isExpanded && depth > 2;

        return (
          <div
            key={t.id}
            data-depth={depth}
            className={`${styles.toast} ${isDestructive ? styles.destructive : ""} ${
              isHiddenDeep ? styles.toastHidden : ""
            }`}
            style={{
              "--stack-depth": depth,
              zIndex: index + 1,
            }}
          >
            <ToastGlyph isDestructive={isDestructive} />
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
        );
      })}
    </div>
  );
}
