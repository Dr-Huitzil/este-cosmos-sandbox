import { useMemo, useCallback } from "react";
import { parseLocalDate } from "@/util/fuel-utils";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const RECLAIM_MESSAGES = {
  added: { title: "LOGGED", description: "Reimbursement confirmed." },
  updated: { title: "UPDATED", description: "Reimbursement updated." },
  deletedTitle: "REIMBURSEMENT DELETED",
};
const getDeleteDescription = (entry) => `Reimbursement (${entry.day}) removed.`;

export function useReclaim({ user, firestore, toast, selectedVehicleId, onCloseModal }) {
  const parseReclaimForm = useCallback(
    (form) => {
      const fd = new FormData(form);
      const amount = parseFloat(fd.get("amount"));
      const day = fd.get("date");

      if (!Number.isFinite(amount) || amount <= 0 || amount > 99_999) {
        toast({
          variant: "destructive",
          title: "Invalid Amount",
          description: "Reimbursement amount must be between 0 and 99,999.",
        });
        return null;
      }
      if (!day) {
        toast({
          variant: "destructive",
          title: "Missing Date",
          description: "Please select a reimbursement date.",
        });
        return null;
      }

      return {
        day,
        amount,
        description: String(fd.get("description") ?? "").trim().slice(0, 500),
      };
    },
    [toast],
  );

  const {
    entries: reclaimEntries,
    addEntry: handleAddReclaim,
    updateEntry: handleUpdateReclaim,
    deleteEntry: handleDeleteReclaim,
  } = useVehicleSubcollection({
    user,
    firestore,
    toast,
    selectedVehicleId,
    subcollection: "reclaimEntries",
    parseForm: parseReclaimForm,
    onCloseModal,
    messages: RECLAIM_MESSAGES,
    getDeleteDescription,
  });

  const sortedReclaimEntries = useMemo(
    () =>
      [...reclaimEntries].sort(
        (a, b) => parseLocalDate(b.day).getTime() - parseLocalDate(a.day).getTime(),
      ),
    [reclaimEntries],
  );

  return {
    reclaimEntries,
    sortedReclaimEntries,
    handleAddReclaim,
    handleUpdateReclaim,
    handleDeleteReclaim,
  };
}
