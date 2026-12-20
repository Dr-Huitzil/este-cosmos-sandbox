import { useRef, useState, useCallback, useEffect } from "react";
import styles from "./holdToConfirmButton.module.css";

/**
 * Press-and-hold destructive action button with a neo-brutalist fill sweep.
 * Supports mouse/touch pointer hold as well as Space/Enter keyboard hold.
 *
 * @param {{
 *   onConfirm: () => void,
 *   durationMs?: number,
 *   className?: string,
 *   title?: string,
 *   children: React.ReactNode,
 *   'aria-label'?: string,
 *   disabled?: boolean,
 * }} props
 */
export function HoldToConfirmButton({
  onConfirm,
  durationMs = 700,
  className = "",
  title,
  children,
  disabled = false,
  "aria-label": ariaLabel,
}) {
  const [isHolding, setIsHolding] = useState(false);
  const timerRef = useRef(null);
  const completedRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsHolding(false);
  }, []);

  const startHold = useCallback(() => {
    if (disabled || timerRef.current) return;
    completedRef.current = false;
    setIsHolding(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      completedRef.current = true;
      setIsHolding(false);
      onConfirm?.();
    }, durationMs);
  }, [disabled, durationMs, onConfirm]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const handleKeyDown = useCallback(
    (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) startHold();
      }
    },
    [startHold],
  );

  const handleKeyUp = useCallback(
    (e) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        cancelHold();
      }
    },
    [cancelHold],
  );

  const handleContextMenu = useCallback((e) => {
    e.preventDefault();
  }, []);

  const resolvedTitle = title ? `${title} (hold to confirm)` : "Hold to confirm";
  const resolvedAriaLabel = ariaLabel ? `${ariaLabel} (hold to confirm)` : undefined;

  return (
    <button
      type="button"
      disabled={disabled}
      className={`${styles.holdBtn} ${className}`}
      data-holding={isHolding ? "true" : "false"}
      style={{ "--hold-duration": `${durationMs}ms` }}
      aria-label={resolvedAriaLabel}
      title={resolvedTitle}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={cancelHold}
      onContextMenu={handleContextMenu}
    >
      <span className={styles.progressFill} aria-hidden="true" />
      <span className={styles.content}>{children}</span>
    </button>
  );
}
