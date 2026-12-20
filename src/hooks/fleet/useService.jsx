import { useMemo, useCallback } from "react";
import { parseLocalDate } from "@/util/fuel-utils";
import { distanceToCanonicalMiles } from "@/util/units";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const SERVICE_MESSAGES = {
  added: { title: "LOGGED", description: "Service record saved." },
  updated: { title: "UPDATED", description: "Service record updated." },
  deletedTitle: "RECORD DELETED",
};
const getDeleteDescription = (entry) => `${entry.serviceType} (${entry.date}) removed.`;

export function useService({ user, firestore, toast, selectedVehicleId, unitSystem = "imperial", onCloseModal }) {
  const parseServiceForm = useCallback(
    (form) => {
      const fd = new FormData(form);
      const cost = parseFloat(fd.get("cost"));
      const odo = distanceToCanonicalMiles(parseFloat(fd.get("odometer")), unitSystem);
      const reimbursableFlag = fd.get("reimbursable") === "on";

      if (!Number.isFinite(cost) || cost < 0 || cost > 999_999) {
        toast({
          variant: "destructive",
          title: "Invalid Cost",
          description: "Cost must be a positive number up to 999,999.",
        });
        return null;
      }
      if (!Number.isFinite(odo) || odo < 0 || odo > 9_999_999) {
        toast({
          variant: "destructive",
          title: "Invalid Odometer",
          description: "Must be between 0 and 9,999,999.",
        });
        return null;
      }

      const rAmount = reimbursableFlag ? parseFloat(fd.get("reimbursementAmount")) || 0 : 0;
      return {
        date: fd.get("date"),
        odometerReading: odo,
        serviceType: String(fd.get("serviceType") ?? "").trim().slice(0, 100),
        description: String(fd.get("description") ?? "").trim().slice(0, 500),
        totalCost: cost,
        provider: String(fd.get("provider") ?? "").trim().slice(0, 100),
        reimbursable: reimbursableFlag,
        reimbursementAmount: rAmount,
      };
    },
    [toast, unitSystem],
  );

  const {
    entries: serviceEntries,
    addEntry: handleAddServiceLog,
    updateEntry: handleUpdateServiceLog,
    deleteEntry: handleDeleteServiceLog,
  } = useVehicleSubcollection({
    user,
    firestore,
    toast,
    selectedVehicleId,
    subcollection: "serviceEntries",
    parseForm: parseServiceForm,
    onCloseModal,
    messages: SERVICE_MESSAGES,
    getDeleteDescription,
  });

  const sortedServiceEntries = useMemo(
    () =>
      [...serviceEntries].sort((a, b) => {
        const d1 = parseLocalDate(b.date).getTime();
        const d2 = parseLocalDate(a.date).getTime();
        if (d1 !== d2) return d1 - d2;
        return (b.odometerReading || 0) - (a.odometerReading || 0);
      }),
    [serviceEntries],
  );

  return {
    serviceEntries,
    sortedServiceEntries,
    handleAddServiceLog,
    handleUpdateServiceLog,
    handleDeleteServiceLog,
  };
}
