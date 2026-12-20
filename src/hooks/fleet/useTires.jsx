import { useMemo, useCallback } from "react";
import {
  useCollection,
  useMemoFirebase,
  addDocumentNonBlocking,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
} from "@/firebase";
import { collection, doc, serverTimestamp } from "firebase/firestore";
import { parseLocalDate } from "../../util/fuel-utils";

export function useTires({ user, firestore, toast, selectedVehicleId, handleCloseTireLog }) {
  const tireQuery = useMemoFirebase(() => {
    if (!firestore || !user || !selectedVehicleId) return null;
    return collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "tirePressureEntries");
  }, [firestore, user?.uid, selectedVehicleId]);

  const { data: tireEntriesData } = useCollection(tireQuery);
  const tireEntries = useMemo(() => tireEntriesData || [], [tireEntriesData]);

  const sortedTireEntries = useMemo(
    () =>
      [...tireEntries].sort(
        (a, b) => parseLocalDate(b.date).getTime() - parseLocalDate(a.date).getTime()
      ),
    [tireEntries]
  );

  const parseTireForm = useCallback((form) => {
    const fd = new FormData(form);
    const [fl, fr, rl, rr] = ["fl", "fr", "rl", "rr"].map((k) => parseFloat(fd.get(k)));

    if ([fl, fr, rl, rr].some((v) => !Number.isFinite(v) || v < 0 || v > 200)) {
      toast({ variant: "destructive", title: "Invalid PSI", description: "All tire readings must be between 0 and 200 PSI." });
      return null;
    }
    return { frontLeft: fl, frontRight: fr, rearLeft: rl, rearRight: rr, unit: "PSI" };
  }, [toast]);

  const handleAddTireLog = useCallback(
    (e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId) return;
      const parsed = parseTireForm(e.currentTarget);
      if (!parsed) return;

      const colRef = collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "tirePressureEntries");
      addDocumentNonBlocking(colRef, {
        vehicleId: selectedVehicleId,
        date: new Date().toISOString(),
        ...parsed,
        createdAt: serverTimestamp(),
      });
      handleCloseTireLog();
      e.currentTarget.reset();
      toast({ title: "SYNCED", description: "Hull scan complete." });
    },
    [user, firestore, selectedVehicleId, parseTireForm, toast, handleCloseTireLog]
  );

  const handleUpdateTireLog = useCallback(
    (entryId, e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId || !entryId) return;
      const parsed = parseTireForm(e.currentTarget);
      if (!parsed) return;

      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "tirePressureEntries", entryId);
      updateDocumentNonBlocking(docRef, parsed);
      handleCloseTireLog();
      toast({ title: "UPDATED", description: "Tire scan updated." });
    },
    [user, firestore, selectedVehicleId, parseTireForm, toast, handleCloseTireLog]
  );

  const handleDeleteTireLog = useCallback(
    (entry) => {
      if (!user || !firestore || !selectedVehicleId || !entry?.id) return;
      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "tirePressureEntries", entry.id);
      const { id: _id, ...restoreData } = entry;
      void _id;
      deleteDocumentNonBlocking(docRef);
      toast({
        title: "SCAN DELETED",
        description: "Tire pressure scan removed.",
        action: {
          label: "UNDO",
          onClick: () => setDocumentNonBlocking(docRef, restoreData, { merge: true }),
        },
      });
    },
    [user, firestore, selectedVehicleId, toast]
  );

  return {
    tireEntries,
    sortedTireEntries,
    handleAddTireLog,
    handleUpdateTireLog,
    handleDeleteTireLog,
  };
}
