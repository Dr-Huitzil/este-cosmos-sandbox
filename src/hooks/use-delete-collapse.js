import { useState, useRef, useCallback, useEffect } from "react";

/**
 * Tracks ids currently collapsing before deletion so rows/cards animate out cleanly.
 *
 * @param {number} durationMs
 */
export function useDeleteCollapse(durationMs = 240) {
  const [collapsingIds, setCollapsingIds] = useState(() => new Set());
  const timersRef = useRef(new Map());

  const triggerCollapse = useCallback(
    (id, onComplete) => {
      if (!id) {
        onComplete?.();
        return;
      }
      setCollapsingIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev);
        next.add(id);
        return next;
      });

      const existing = timersRef.current.get(id);
      if (existing) clearTimeout(existing);

      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setCollapsingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        onComplete?.();
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [durationMs],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const isCollapsing = useCallback((id) => collapsingIds.has(id), [collapsingIds]);

  return { isCollapsing, triggerCollapse };
}
