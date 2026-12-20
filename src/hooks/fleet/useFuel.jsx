import { useMemo, useEffect, useRef, useCallback } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { calculateMPG, sortFuelEntries } from "@/util/fuel-utils";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const MAX_BATCH_WRITES = 500;
const FUEL_MESSAGES = {
  added: { title: "LOGGED", description: "Telemetry archived." },
  updated: { title: "UPDATED", description: "Fuel entry updated." },
  deletedTitle: "ENTRY DELETED",
};
const getDeleteDescription = (entry) => `Fuel log (${entry.day}) removed.`;

export function useFuel({ user, firestore, toast, selectedVehicleId, onCloseModal }) {
  const fuelEntriesRef = useRef([]);

  const parseFuelForm = useCallback(
    (form, existingId) => {
      const fd = new FormData(form);
      const odo = parseInt(fd.get("odometer"), 10);
      const qty = parseFloat(fd.get("quantity"));
      const day = fd.get("day");
      const fullFlag = fd.get("isFull") === "on";

      if (!Number.isFinite(odo) || odo < 0 || odo > 9_999_999) {
        toast({
          variant: "destructive",
          title: "Invalid Odometer",
          description: "Must be a number between 0 and 9,999,999.",
        });
        return null;
      }
      if (!Number.isFinite(qty) || qty <= 0 || qty > 9_999) {
        toast({
          variant: "destructive",
          title: "Invalid Quantity",
          description: "Fuel quantity must be between 0 and 9,999.",
        });
        return null;
      }
      if (!day) {
        toast({
          variant: "destructive",
          title: "Missing Date",
          description: "Please select a fill-up date.",
        });
        return null;
      }

      const station = String(fd.get("gasStation") ?? "").trim().slice(0, 100);
      let totalPrice = parseFloat(fd.get("totalPrice"));
      let fuelPrice = parseFloat(fd.get("fuelPrice"));
      if (isNaN(fuelPrice) && !isNaN(totalPrice) && qty > 0) {
        fuelPrice = Number((totalPrice / qty).toFixed(3));
      } else if (isNaN(totalPrice) && !isNaN(fuelPrice) && qty > 0) {
        totalPrice = Number((fuelPrice * qty).toFixed(2));
      }

      const mileage = calculateMPG(
        { id: existingId, odometer: odo, fuelQuantity: qty, isFull: fullFlag, day },
        fuelEntriesRef.current,
      );

      return {
        day,
        odometer: odo,
        fuelQuantity: qty,
        fuelPrice: fuelPrice || 0,
        totalPrice: totalPrice || 0,
        gasStation: station,
        isFull: fullFlag,
        mileage,
      };
    },
    [toast],
  );

  const {
    entries: fuelEntries,
    addEntry: handleAddFuelLog,
    updateEntry: handleUpdateFuelLog,
    deleteEntry: handleDeleteFuelLog,
  } = useVehicleSubcollection({
    user,
    firestore,
    toast,
    selectedVehicleId,
    subcollection: "fuelEntries",
    parseForm: parseFuelForm,
    onCloseModal,
    messages: FUEL_MESSAGES,
    getDeleteDescription,
  });

  useEffect(() => {
    fuelEntriesRef.current = fuelEntries;
  }, [fuelEntries]);

  const sortedFuelEntries = useMemo(() => sortFuelEntries(fuelEntries), [fuelEntries]);

  const handleMigrateMPG = useCallback(async () => {
    if (!user || !firestore || !selectedVehicleId) return;
    toast({ title: "CALIBRATION STARTED", description: "Recalculating telemetry vectors..." });
    try {
      const allEntries = [...fuelEntries].sort((a, b) => (a.odometer || 0) - (b.odometer || 0));
      const updates = [];
      for (const entry of allEntries) {
        const newMPG = calculateMPG(entry, allEntries);
        if (entry.mileage !== newMPG) {
          updates.push({ id: entry.id, mileage: newMPG });
        }
      }
      for (let i = 0; i < updates.length; i += MAX_BATCH_WRITES) {
        const batch = writeBatch(firestore);
        for (const item of updates.slice(i, i + MAX_BATCH_WRITES)) {
          const docRef = doc(
            firestore,
            "userProfiles",
            user.uid,
            "vehicles",
            selectedVehicleId,
            "fuelEntries",
            item.id,
          );
          batch.update(docRef, { mileage: item.mileage });
        }
        await batch.commit();
      }
      toast({ title: "CALIBRATION COMPLETE", description: `Updated ${updates.length} entries.` });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "CALIBRATION FAILED",
        description: "Neural link interrupted.",
      });
      console.error(err);
    }
  }, [user, firestore, selectedVehicleId, fuelEntries, toast]);

  return {
    fuelEntries,
    sortedFuelEntries,
    handleAddFuelLog,
    handleUpdateFuelLog,
    handleDeleteFuelLog,
    handleMigrateMPG,
  };
}
