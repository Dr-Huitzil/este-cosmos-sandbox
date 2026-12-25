import { useMemo, useEffect, useRef, useCallback } from "react";
import { doc, writeBatch } from "firebase/firestore";
import { buildMpgMap, calculateAverageMPG, calculateMPG, sortFuelEntries } from "@/util/fuel-utils";
import { scoreSingleFillUp } from "@/util/telemetry-ml";
import { distanceToCanonicalMiles, volumeToCanonicalGallons } from "@/util/units";
import { updateDocumentNonBlocking } from "@/firebase";
import { useVehicleSubcollection } from "./useVehicleSubcollection";

const MAX_BATCH_WRITES = 500;
const FUEL_MESSAGES = {
  added: { title: "LOGGED", description: "Fuel entry saved." },
  updated: { title: "UPDATED", description: "Fuel entry updated." },
  deletedTitle: "ENTRY DELETED",
};
const getDeleteDescription = (entry) => `Fuel log (${entry.day}) removed.`;

export function useFuel({ user, firestore, toast, selectedVehicleId, unitSystem = "imperial", onCloseModal }) {
  const fuelEntriesRef = useRef([]);

  const parseFuelForm = useCallback(
    (form, existingId) => {
      const fd = new FormData(form);
      const rawOdo = parseFloat(fd.get("odometer"));
      const rawQty = parseFloat(fd.get("quantity"));
      const odo = distanceToCanonicalMiles(rawOdo, unitSystem);
      const qty = volumeToCanonicalGallons(rawQty, unitSystem);
      const day = fd.get("day");
      const fullFlag = fd.get("isFull") === "on";

      if (!Number.isFinite(odo) || odo < 0 || odo > 9_999_999) {
        toast({
          variant: "destructive",
          title: "Invalid Odometer",
          description: `Must be a valid reading (${unitSystem === "metric" ? "km" : "mi"}).`,
        });
        return null;
      }
      if (!Number.isFinite(qty) || qty <= 0 || qty > 9_999) {
        toast({
          variant: "destructive",
          title: "Invalid Quantity",
          description: `Fuel volume must be greater than 0 (${unitSystem === "metric" ? "L" : "gal"}).`,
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
      const notes = String(fd.get("notes") ?? "").trim().slice(0, 500);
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

      const entryData = {
        day,
        odometer: odo,
        fuelQuantity: qty,
        fuelPrice: fuelPrice || 0,
        totalPrice: totalPrice || 0,
        gasStation: station,
        notes,
        isFull: fullFlag,
        mileage,
      };
      const ml = scoreSingleFillUp(
        existingId ? { id: existingId, ...entryData } : entryData,
        fuelEntriesRef.current,
      );

      return {
        ...entryData,
        anomalyScore: ml.status === "partial" || ml.status === "calibrating" ? null : ml.score,
        anomalyStatus: ml.status,
      };
    },
    [toast, unitSystem],
  );

  const userId = user?.uid;

  const syncVehicleSummary = useCallback(
    (nextEntries) => {
      if (!userId || !firestore || !selectedVehicleId) return;
      const sorted = sortFuelEntries(nextEntries);
      const latestOdometer = sorted.length > 0 ? sorted[0].odometer ?? null : null;
      const averageMpg = calculateAverageMPG(nextEntries);
      const vehicleRef = doc(firestore, "userProfiles", userId, "vehicles", selectedVehicleId);
      updateDocumentNonBlocking(vehicleRef, { latestOdometer, averageMpg });
    },
    [userId, firestore, selectedVehicleId],
  );

  const handleFuelMutate = useCallback(
    ({ action, entryId, entry }) => {
      const current = fuelEntriesRef.current;
      let nextEntries = current;
      if (action === "add") {
        nextEntries = [...current, { id: "__pending__", ...entry }];
        const ml = scoreSingleFillUp({ id: "__pending__", ...entry }, current);
        if (ml.status === "degradation") {
          toast({
            variant: "destructive",
            title: "EFFICIENCY DROP DETECTED",
            description: `${ml.mpg.toFixed(1)} MPG — ${ml.reason}.`,
          });
        } else if (ml.status === "artifact") {
          toast({
            title: "CHECK FILL-UP LOG",
            description: ml.reason,
          });
        }
      } else if (action === "update") {
        nextEntries = current.map((e) => (e.id === entryId ? { ...e, ...entry } : e));
      } else if (action === "delete") {
        nextEntries = current.filter((e) => e.id !== entryId);
      } else if (action === "restore") {
        nextEntries = current.some((e) => e.id === entryId) ? current : [...current, entry];
      }
      syncVehicleSummary(nextEntries);
    },
    [syncVehicleSummary, toast],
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
    onMutate: handleFuelMutate,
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
      const mpgMap = buildMpgMap(allEntries);
      const updates = [];
      for (const entry of allEntries) {
        const newMPG = mpgMap.get(entry.id ?? entry) ?? 0;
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
      syncVehicleSummary(allEntries);
      toast({ title: "CALIBRATION COMPLETE", description: `Updated ${updates.length} entries.` });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "CALIBRATION FAILED",
        description: "Unable to sync calibrated mileage values.",
      });
      console.error(err);
    }
  }, [user, firestore, selectedVehicleId, fuelEntries, syncVehicleSummary, toast]);

  return {
    fuelEntries,
    sortedFuelEntries,
    handleAddFuelLog,
    handleUpdateFuelLog,
    handleDeleteFuelLog,
    handleMigrateMPG,
  };
}
