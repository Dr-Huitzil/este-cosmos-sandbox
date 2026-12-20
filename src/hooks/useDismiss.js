import { useEffect } from "react";

/**
 * Calls `onDismiss` when Escape is pressed or a pointerdown happens outside all given refs.
 */
export function useDismiss(isOpen, refs, onDismiss) {
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e) => {
      if (e.key === "Escape") onDismiss();
    };
    const onPointerDown = (e) => {
      const clickedInside = refs.some((ref) => ref.current?.contains(e.target));
      if (!clickedInside) onDismiss();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isOpen, refs, onDismiss]);
}
