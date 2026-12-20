import { useMemo, useCallback } from "react";
import { getLocalDateString, parseLocalDate } from "@/util/fuel-utils";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const TIRE_MESSAGES = {
  added: { title: "LOGGED", description: "Tire pressure scan saved." },
  updated: { title: "UPDATED", description: "Tire pressure scan updated." },
  deletedTitle: "SCAN DELETED",
};
const getDeleteDescription = (entry) =>
  `Tire pressure scan (${String(entry.date || "").slice(0, 10)}) removed.`;

export function useTires({ user, firestore, toast, selectedVehicleId, onCloseModal }) {
  const parseTireForm = useCallback(
    (form) => {
      const fd = new FormData(form);
      const rawDate = String(fd.get("date") ?? "").trim();
      const [fl, fr, rl, rr] = ["fl", "fr", "rl", "rr"].map((k) => parseFloat(fd.get(k)));

      if ([fl, fr, rl, rr].some((v) => !Number.isFinite(v) || v < 0 || v > 200)) {
        toast({
          variant: "destructive",
          title: "Invalid PSI",
          description: "All tire readings must be between 0 and 200 PSI.",
        });
        return null;
      }
      const date = rawDate || getLocalDateString();
      return { date, frontLeft: fl, frontRight: fr, rearLeft: rl, rearRight: rr, unit: "PSI" };
    },
    [toast],
  );

  const {
    entries: tireEntries,
    addEntry: handleAddTireLog,
    updateEntry: handleUpdateTireLog,
    deleteEntry: handleDeleteTireLog,
  } = useVehicleSubcollection({
    user,
    firestore,
    toast,
    selectedVehicleId,
    subcollection: "tirePressureEntries",
    parseForm: parseTireForm,
    onCloseModal,
    messages: TIRE_MESSAGES,
    getDeleteDescription,
  });

  const sortedTireEntries = useMemo(
    () =>
      [...tireEntries].sort(
        (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime(),
      ),
    [tireEntries],
  );

  return {
    tireEntries,
    sortedTireEntries,
    handleAddTireLog,
    handleUpdateTireLog,
    handleDeleteTireLog,
  };
}
