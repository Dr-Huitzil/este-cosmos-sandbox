import { useMemo, useEffect, useRef, useCallback } from "react";
import {
  useCollection,
  useMemoFirebase,
  addDocumentNonBlocking,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
} from "@/firebase";
import { collection, doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { calculateMPG, sortFuelEntries } from "../../util/fuel-utils";

const MAX_BATCH_WRITES = 500;

export function useFuel({ user, firestore, toast, selectedVehicleId, isFull, handleCloseFuelLog }) {
  const fuelQuery = useMemoFirebase(() => {
    if (!firestore || !user || !selectedVehicleId) return null;
    return collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "fuelEntries");
  }, [firestore, user?.uid, selectedVehicleId]);

  const { data: fuelEntriesData } = useCollection(fuelQuery);
  const fuelEntries = useMemo(() => fuelEntriesData || [], [fuelEntriesData]);

  const sortedFuelEntries = useMemo(() => sortFuelEntries(fuelEntries), [fuelEntries]);

  const fuelEntriesRef = useRef(fuelEntries);
  useEffect(() => {
    fuelEntriesRef.current = fuelEntries;
  }, [fuelEntries]);

  const parseFuelForm = useCallback((form, existingId) => {
    const fd = new FormData(form);
    const odo = parseInt(fd.get("odometer"), 10);
    const qty = parseFloat(fd.get("quantity"));
    const day = fd.get("day");
    const fullFlag = fd.has("isFull") ? fd.get("isFull") === "on" : Boolean(isFull);

    if (!Number.isFinite(odo) || odo < 0 || odo > 9_999_999) {
      toast({ variant: "destructive", title: "Invalid Odometer", description: "Must be a number between 0 and 9,999,999." });
      return null;
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 9_999) {
      toast({ variant: "destructive", title: "Invalid Quantity", description: "Fuel quantity must be between 0 and 9,999." });
      return null;
    }
    if (!day) {
      toast({ variant: "destructive", title: "Missing Date", description: "Please select a fill-up date." });
      return null;
    }

    const station = String(fd.get("gasStation") ?? "").trim().slice(0, 100);
    let totalPrice = parseFloat(fd.get("totalPrice"));
    let fuelPrice = parseFloat(fd.get("fuelPrice"));
    if (isNaN(fuelPrice) && !isNaN(totalPrice) && qty > 0) fuelPrice = Number((totalPrice / qty).toFixed(3));
    else if (isNaN(totalPrice) && !isNaN(fuelPrice) && qty > 0) totalPrice = Number((fuelPrice * qty).toFixed(2));

    const mileage = calculateMPG(
      { id: existingId, odometer: odo, fuelQuantity: qty, isFull: fullFlag, day },
      fuelEntriesRef.current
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
  }, [toast, isFull]);

  const handleAddFuelLog = useCallback(
    (e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId) return;
      const parsed = parseFuelForm(e.currentTarget);
      if (!parsed) return;

      const colRef = collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "fuelEntries");
      addDocumentNonBlocking(colRef, {
        vehicleId: selectedVehicleId,
        ...parsed,
        createdAt: serverTimestamp(),
      });
      handleCloseFuelLog();
      e.currentTarget.reset();
      toast({ title: "LOGGED", description: "Telemetry archived." });
    },
    [user, firestore, selectedVehicleId, parseFuelForm, toast, handleCloseFuelLog]
  );

  const handleUpdateFuelLog = useCallback(
    (entryId, e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId || !entryId) return;
      const parsed = parseFuelForm(e.currentTarget, entryId);
      if (!parsed) return;

      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "fuelEntries", entryId);
      updateDocumentNonBlocking(docRef, parsed);
      handleCloseFuelLog();
      toast({ title: "UPDATED", description: "Fuel entry updated." });
    },
    [user, firestore, selectedVehicleId, parseFuelForm, toast, handleCloseFuelLog]
  );

  const handleDeleteFuelLog = useCallback(
    (entry) => {
      if (!user || !firestore || !selectedVehicleId || !entry?.id) return;
      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "fuelEntries", entry.id);
      const { id: _id, ...restoreData } = entry;
      void _id;
      deleteDocumentNonBlocking(docRef);
      toast({
        title: "ENTRY DELETED",
        description: `Fuel log (${entry.day}) removed.`,
        action: {
          label: "UNDO",
          onClick: () => setDocumentNonBlocking(docRef, restoreData, { merge: true }),
        },
      });
    },
    [user, firestore, selectedVehicleId, toast]
  );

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
          const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "fuelEntries", item.id);
          batch.update(docRef, { mileage: item.mileage });
        }
        await batch.commit();
      }
      toast({ title: "CALIBRATION COMPLETE", description: `Updated ${updates.length} entries.` });
    } catch (err) {
      toast({ variant: "destructive", title: "CALIBRATION FAILED", description: "Neural link interrupted." });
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
