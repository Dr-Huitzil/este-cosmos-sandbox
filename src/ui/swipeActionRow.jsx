import { useState, useRef, useCallback } from "react";
import { Pencil, Trash2, ChevronLeft } from "lucide-react";
import { HoldToConfirmButton } from "./holdToConfirmButton";
import styles from "./swipeActionRow.module.css";

const RAIL_WIDTH_PX = 128; // matches 8rem (.actionsRail)
const SNAP_THRESHOLD_PX = 48;

/**
 * Compact mobile row with swipe-left-to-reveal Edit & Hold-to-Delete actions.
 * Includes a subtle chevron toggle button for tap/keyboard users.
 *
 * @param {{
 *   children: React.ReactNode,
 *   onEdit: () => void,
 *   onDelete: () => void,
 *   editLabel: string,
 *   deleteLabel: string,
 *   isCollapsing?: boolean,
 *   holdDurationMs?: number,
 * }} props
 */
export function SwipeActionRow({
  children,
  onEdit,
  onDelete,
  editLabel,
  deleteLabel,
  isCollapsing = false,
  holdDurationMs = 650,
}) {
  const [offsetX, setOffsetX] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const gestureRef = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startOffset: 0,
    currentOffset: 0,
    horizontal: null,
  });

  const handlePointerDown = useCallback(
    (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest("button")) return;
      const startOffset = isOpen ? -RAIL_WIDTH_PX : 0;
      gestureRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startOffset,
        currentOffset: startOffset,
        horizontal: null,
      };
    },
    [isOpen],
  );

  const handlePointerMove = useCallback((e) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;

    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;

    if (g.horizontal === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      g.horizontal = Math.abs(dx) > Math.abs(dy) * 1.15;
      if (!g.horizontal) {
        g.active = false;
        return;
      }
      setIsDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    const raw = g.startOffset + dx;
    const clamped = Math.max(-RAIL_WIDTH_PX, Math.min(0, raw));
    g.currentOffset = clamped;
    setOffsetX(clamped);
  }, []);

  const finishGesture = useCallback((e) => {
    const g = gestureRef.current;
    if (!g.active || g.pointerId !== e.pointerId) return;
    g.active = false;

    if (g.horizontal) {
      const shouldOpen = g.currentOffset < -SNAP_THRESHOLD_PX;
      setIsOpen(shouldOpen);
      setOffsetX(shouldOpen ? -RAIL_WIDTH_PX : 0);
    }
    setIsDragging(false);
  }, []);

  const handleToggleReveal = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      setOffsetX(next ? -RAIL_WIDTH_PX : 0);
      return next;
    });
  }, []);

  const handleEditClick = useCallback(() => {
    setIsOpen(false);
    setOffsetX(0);
    onEdit?.();
  }, [onEdit]);

  const handleDeleteConfirm = useCallback(() => {
    setIsOpen(false);
    setOffsetX(0);
    onDelete?.();
  }, [onDelete]);

  return (
    <div
      className={`${styles.swipeRow} ${isCollapsing ? styles.swipeRowCollapsing : ""}`}
      data-swipe-open={isOpen ? "true" : "false"}
    >
      <div className={styles.actionsRail} aria-hidden={!isOpen} inert={!isOpen}>
        <button
          type="button"
          className={`${styles.railBtn} ${styles.editBtn}`}
          aria-label={editLabel}
          onClick={handleEditClick}
        >
          <Pencil size={14} />
          <span>EDIT</span>
        </button>
        <HoldToConfirmButton
          className={`${styles.railBtn} ${styles.deleteBtn}`}
          aria-label={deleteLabel}
          title={deleteLabel}
          durationMs={holdDurationMs}
          onConfirm={handleDeleteConfirm}
        >
          <Trash2 size={14} />
          <span>HOLD</span>
        </HoldToConfirmButton>
      </div>

      <div
        className={`${styles.surface} ${isDragging ? styles.surfaceDragging : ""}`}
        style={{ transform: `translateX(${offsetX}px)` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
      >
        <div className={styles.content}>{children}</div>
        <button
          type="button"
          className={styles.revealToggle}
          aria-label={isOpen ? "Hide row actions" : "Show row actions"}
          aria-expanded={isOpen}
          onClick={handleToggleReveal}
        >
          <ChevronLeft
            size={16}
            className={`${styles.revealIcon} ${isOpen ? styles.revealIconOpen : ""}`}
          />
        </button>
      </div>
    </div>
  );
}
