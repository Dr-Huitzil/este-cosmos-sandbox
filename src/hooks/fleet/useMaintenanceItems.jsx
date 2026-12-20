import { useMemo, useCallback } from "react";
import { distanceToCanonicalMiles } from "@/util/units";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const REMINDER_MESSAGES = {
  added: { title: "REMINDER ADDED", description: "Maintenance schedule saved." },
  updated: { title: "REMINDER UPDATED", description: "Maintenance schedule updated." },
  deletedTitle: "REMINDER DELETED",
};
const getDeleteDescription = (entry) => `${entry.name || "Maintenance item"} removed.`;

/**
 * Custom recurring maintenance reminders per vehicle (mileage-based, date-based, or both).
 */
export function useMaintenanceItems({
  user,
  firestore,
  toast,
  selectedVehicleId,
  unitSystem = "imperial",
  onCloseModal,
}) {
  const parseReminderForm = useCallback(
    (form) => {
      const fd = new FormData(form);
      const name = String(fd.get("name") ?? "").trim().slice(0, 80);
      const rawInterval = String(fd.get("intervalMiles") ?? "").trim();
      const rawLastOdo = String(fd.get("lastServiceOdometer") ?? "").trim();
      const dueDate = String(fd.get("dueDate") ?? "").trim().slice(0, 20);
      const notes = String(fd.get("notes") ?? "").trim().slice(0, 300);

      if (!name) {
        toast({
          variant: "destructive",
          title: "Missing Name",
          description: "Enter a maintenance item name (e.g., Air Filter or Registration).",
        });
        return null;
      }

      const intervalMiles = rawInterval
        ? distanceToCanonicalMiles(parseFloat(rawInterval), unitSystem)
        : null;
      if (intervalMiles !== null && (!Number.isFinite(intervalMiles) || intervalMiles < 100 || intervalMiles > 500_000)) {
        toast({
          variant: "destructive",
          title: "Invalid Interval",
          description: "Interval must correspond to 100–500,000 miles.",
        });
        return null;
      }

      const lastServiceOdometer = rawLastOdo
        ? distanceToCanonicalMiles(parseFloat(rawLastOdo), unitSystem)
        : null;
      if (
        lastServiceOdometer !== null &&
        (!Number.isFinite(lastServiceOdometer) || lastServiceOdometer < 0 || lastServiceOdometer > 9_999_999)
      ) {
        toast({
          variant: "destructive",
          title: "Invalid Odometer",
          description: "Last service odometer must be a valid non-negative number.",
        });
        return null;
      }

      if (intervalMiles === null && !dueDate) {
        toast({
          variant: "destructive",
          title: "Schedule Required",
          description: "Provide a mileage interval, a due date, or both.",
        });
        return null;
      }

      return {
        name,
        intervalMiles,
        lastServiceOdometer,
        dueDate,
        notes,
      };
    },
    [toast, unitSystem],
  );

  const {
    entries: maintenanceItems,
    addEntry: handleAddMaintenanceItem,
    updateEntry: handleUpdateMaintenanceItem,
    deleteEntry: handleDeleteMaintenanceItem,
  } = useVehicleSubcollection({
    user,
    firestore,
    toast,
    selectedVehicleId,
    subcollection: "maintenanceItems",
    parseForm: parseReminderForm,
    onCloseModal,
    messages: REMINDER_MESSAGES,
    getDeleteDescription,
  });

  const sortedMaintenanceItems = useMemo(
    () => [...maintenanceItems].sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
    [maintenanceItems],
  );

  return {
    maintenanceItems,
    sortedMaintenanceItems,
    handleAddMaintenanceItem,
    handleUpdateMaintenanceItem,
    handleDeleteMaintenanceItem,
  };
}
