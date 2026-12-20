import { useMemo, useCallback } from "react";
import { parseLocalDate } from "@/util/fuel-utils";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const TIRE_MESSAGES = {
  added: { title: "SYNCED", description: "Hull scan complete." },
  updated: { title: "UPDATED", description: "Tire scan updated." },
  deletedTitle: "SCAN DELETED",
};
const getAddDefaults = () => ({ date: new Date().toISOString() });
const getDeleteDescription = () => "Tire pressure scan removed.";

export function useTires({ user, firestore, toast, selectedVehicleId, onCloseModal }) {
  const parseTireForm = useCallback(
    (form) => {
      const fd = new FormData(form);
      const [fl, fr, rl, rr] = ["fl", "fr", "rl", "rr"].map((k) => parseFloat(fd.get(k)));

      if ([fl, fr, rl, rr].some((v) => !Number.isFinite(v) || v < 0 || v > 200)) {
        toast({
          variant: "destructive",
          title: "Invalid PSI",
          description: "All tire readings must be between 0 and 200 PSI.",
        });
        return null;
      }
      return { frontLeft: fl, frontRight: fr, rearLeft: rl, rearRight: rr, unit: "PSI" };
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
    addDefaults: getAddDefaults,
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
