import { useMemo, useCallback } from "react";
import { collection, doc, serverTimestamp } from "firebase/firestore";
import {
  useCollection,
  useMemoFirebase,
  addDocumentNonBlocking,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
} from "@/firebase";

/**
 * Shared Firestore CRUD + undo-toast hook for a vehicle subcollection.
 */
export function useVehicleSubcollection({
  user,
  firestore,
  toast,
  selectedVehicleId,
  subcollection,
  parseForm,
  onCloseModal,
  addDefaults = {},
  messages,
  getDeleteDescription,
}) {
  const userId = user?.uid;

  const queryRef = useMemoFirebase(() => {
    if (!firestore || !userId || !selectedVehicleId) return null;
    return collection(firestore, "userProfiles", userId, "vehicles", selectedVehicleId, subcollection);
  }, [firestore, userId, selectedVehicleId, subcollection]);

  const { data } = useCollection(queryRef);
  const entries = useMemo(() => data || [], [data]);

  const addEntry = useCallback(
    (e) => {
      e.preventDefault();
      if (!userId || !firestore || !selectedVehicleId) return;
      const parsed = parseForm(e.currentTarget);
      if (!parsed) return;

      const extra = typeof addDefaults === "function" ? addDefaults() : addDefaults;
      const colRef = collection(
        firestore,
        "userProfiles",
        userId,
        "vehicles",
        selectedVehicleId,
        subcollection,
      );
      addDocumentNonBlocking(colRef, {
        vehicleId: selectedVehicleId,
        ...extra,
        ...parsed,
        createdAt: serverTimestamp(),
      });
      onCloseModal?.();
      e.currentTarget.reset();
      toast(messages.added);
    },
    [userId, firestore, selectedVehicleId, subcollection, parseForm, addDefaults, onCloseModal, toast, messages],
  );

  const updateEntry = useCallback(
    (entryId, e) => {
      e.preventDefault();
      if (!userId || !firestore || !selectedVehicleId || !entryId) return;
      const parsed = parseForm(e.currentTarget, entryId);
      if (!parsed) return;

      const docRef = doc(
        firestore,
        "userProfiles",
        userId,
        "vehicles",
        selectedVehicleId,
        subcollection,
        entryId,
      );
      updateDocumentNonBlocking(docRef, parsed);
      onCloseModal?.();
      toast(messages.updated);
    },
    [userId, firestore, selectedVehicleId, subcollection, parseForm, onCloseModal, toast, messages],
  );

  const deleteEntry = useCallback(
    (entry) => {
      if (!userId || !firestore || !selectedVehicleId || !entry?.id) return;
      const docRef = doc(
        firestore,
        "userProfiles",
        userId,
        "vehicles",
        selectedVehicleId,
        subcollection,
        entry.id,
      );
      const { id: _id, ...restoreData } = entry;
      void _id;
      deleteDocumentNonBlocking(docRef);
      toast({
        title: messages.deletedTitle,
        description: getDeleteDescription(entry),
        action: {
          label: "UNDO",
          onClick: () => setDocumentNonBlocking(docRef, restoreData, { merge: true }),
        },
      });
    },
    [userId, firestore, selectedVehicleId, subcollection, toast, messages, getDeleteDescription],
  );

  return { entries, addEntry, updateEntry, deleteEntry };
}
