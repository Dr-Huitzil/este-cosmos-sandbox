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

export function useReclaim({ user, firestore, toast, selectedVehicleId, handleCloseReclaim }) {
  const reclaimQuery = useMemoFirebase(() => {
    if (!firestore || !user || !selectedVehicleId) return null;
    return collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "reclaimEntries");
  }, [firestore, user?.uid, selectedVehicleId]);

  const { data: reclaimEntriesData } = useCollection(reclaimQuery);
  const reclaimEntries = useMemo(() => reclaimEntriesData || [], [reclaimEntriesData]);

  const parseReclaimForm = useCallback((form) => {
    const fd = new FormData(form);
    const amount = parseFloat(fd.get("amount"));
    const day = fd.get("date");

    if (!Number.isFinite(amount) || amount <= 0 || amount > 99_999) {
      toast({ variant: "destructive", title: "Invalid Amount", description: "Reclaim amount must be between 0 and 99,999." });
      return null;
    }
    if (!day) {
      toast({ variant: "destructive", title: "Missing Date", description: "Please select a reclaim date." });
      return null;
    }

    return {
      day,
      amount,
      description: String(fd.get("description") ?? "").trim().slice(0, 500),
    };
  }, [toast]);

  const handleAddReclaim = useCallback(
    (e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId) return;
      const parsed = parseReclaimForm(e.currentTarget);
      if (!parsed) return;

      const colRef = collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "reclaimEntries");
      addDocumentNonBlocking(colRef, {
        vehicleId: selectedVehicleId,
        ...parsed,
        createdAt: serverTimestamp(),
      });
      handleCloseReclaim();
      e.currentTarget.reset();
      toast({ title: "LOGGED", description: "Berry deposit confirmed." });
    },
    [user, firestore, selectedVehicleId, parseReclaimForm, toast, handleCloseReclaim]
  );

  const handleUpdateReclaim = useCallback(
    (entryId, e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId || !entryId) return;
      const parsed = parseReclaimForm(e.currentTarget);
      if (!parsed) return;

      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "reclaimEntries", entryId);
      updateDocumentNonBlocking(docRef, parsed);
      handleCloseReclaim();
      toast({ title: "UPDATED", description: "Reclaim updated." });
    },
    [user, firestore, selectedVehicleId, parseReclaimForm, toast, handleCloseReclaim]
  );

  const handleDeleteReclaim = useCallback(
    (entry) => {
      if (!user || !firestore || !selectedVehicleId || !entry?.id) return;
      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "reclaimEntries", entry.id);
      const { id: _id, ...restoreData } = entry;
      void _id;
      deleteDocumentNonBlocking(docRef);
      toast({
        title: "RECLAIM DELETED",
        description: `Reclaim (${entry.day}) removed.`,
        action: {
          label: "UNDO",
          onClick: () => setDocumentNonBlocking(docRef, restoreData, { merge: true }),
        },
      });
    },
    [user, firestore, selectedVehicleId, toast]
  );

  return {
    reclaimEntries,
    handleAddReclaim,
    handleUpdateReclaim,
    handleDeleteReclaim,
  };
}
