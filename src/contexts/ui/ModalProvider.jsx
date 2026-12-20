import { useState, useCallback, useMemo } from "react";
import { ModalContext } from "./contexts";

export function ModalProvider({ children }) {
  const [activeModal, setActiveModal] = useState(null); // { type, entry } | null
  const [isFabOpen, setIsFabOpen] = useState(false);

  const openModal = useCallback((type, entry = null) => {
    setActiveModal({ type, entry });
  }, []);

  const closeModal = useCallback(() => {
    setActiveModal(null);
  }, []);

  const toggleFab = useCallback(() => {
    setIsFabOpen((v) => !v);
  }, []);

  const closeFab = useCallback(() => {
    setIsFabOpen(false);
  }, []);

  const openFromFab = useCallback((type) => {
    setActiveModal({ type, entry: null });
    setIsFabOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      activeModal,
      isFabOpen,
      openModal,
      closeModal,
      toggleFab,
      closeFab,
      openFromFab,
    }),
    [activeModal, isFabOpen, openModal, closeModal, toggleFab, closeFab, openFromFab],
  );

  return <ModalContext value={value}>{children}</ModalContext>;
}
