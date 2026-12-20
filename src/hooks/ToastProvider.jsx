import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { ToastActionsContext, ToastStateContext } from "@/hooks/use-toast";

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(({ title, description, variant, action, duration }) => {
    const id = nextIdRef.current++;
    const timeoutMs = duration ?? (action ? 5000 : 3000);
    setToasts((prev) => [...prev, { id, title, description, variant, action }]);
    const timer = setTimeout(() => {
      timersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, timeoutMs);
    timersRef.current.set(id, timer);
    return id;
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const actionsValue = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastActionsContext value={actionsValue}>
      <ToastStateContext value={toasts}>{children}</ToastStateContext>
    </ToastActionsContext>
  );
}
