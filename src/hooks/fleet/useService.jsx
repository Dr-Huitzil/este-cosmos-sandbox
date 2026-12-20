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

export function useService({ user, firestore, toast, selectedVehicleId, handleCloseServiceLog }) {
  const serviceQuery = useMemoFirebase(() => {
    if (!firestore || !user || !selectedVehicleId) return null;
    return collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "serviceEntries");
  }, [firestore, user?.uid, selectedVehicleId]);

  const { data: serviceEntriesData } = useCollection(serviceQuery);
  const serviceEntries = useMemo(() => serviceEntriesData || [], [serviceEntriesData]);

  const sortedServiceEntries = useMemo(
    () =>
      [...serviceEntries].sort((a, b) => {
        const d1 = parseLocalDate(b.date).getTime();
        const d2 = parseLocalDate(a.date).getTime();
        if (d1 !== d2) return d1 - d2;
        return (b.odometerReading || 0) - (a.odometerReading || 0);
      }),
    [serviceEntries]
  );

  const parseServiceForm = useCallback((form) => {
    const fd = new FormData(form);
    const cost = parseFloat(fd.get("cost"));
    const odo = parseInt(fd.get("odometer"), 10);
    const reimbursableFlag = fd.get("reimbursable") === "on";

    if (!Number.isFinite(cost) || cost < 0 || cost > 999_999) {
      toast({ variant: "destructive", title: "Invalid Cost", description: "Cost must be a positive number up to 999,999." });
      return null;
    }
    if (!Number.isFinite(odo) || odo < 0 || odo > 9_999_999) {
      toast({ variant: "destructive", title: "Invalid Odometer", description: "Must be between 0 and 9,999,999." });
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
  }, [toast]);

  const handleAddServiceLog = useCallback(
    (e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId) return;
      const parsed = parseServiceForm(e.currentTarget);
      if (!parsed) return;

      const colRef = collection(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "serviceEntries");
      addDocumentNonBlocking(colRef, {
        vehicleId: selectedVehicleId,
        ...parsed,
        createdAt: serverTimestamp(),
      });
      handleCloseServiceLog();
      e.currentTarget.reset();
      toast({ title: "ARCHIVED", description: "Refit telemetry confirmed." });
    },
    [user, firestore, selectedVehicleId, parseServiceForm, toast, handleCloseServiceLog]
  );

  const handleUpdateServiceLog = useCallback(
    (entryId, e) => {
      e.preventDefault();
      if (!user || !firestore || !selectedVehicleId || !entryId) return;
      const parsed = parseServiceForm(e.currentTarget);
      if (!parsed) return;

      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "serviceEntries", entryId);
      updateDocumentNonBlocking(docRef, parsed);
      handleCloseServiceLog();
      toast({ title: "UPDATED", description: "Service record updated." });
    },
    [user, firestore, selectedVehicleId, parseServiceForm, toast, handleCloseServiceLog]
  );

  const handleDeleteServiceLog = useCallback(
    (entry) => {
      if (!user || !firestore || !selectedVehicleId || !entry?.id) return;
      const docRef = doc(firestore, "userProfiles", user.uid, "vehicles", selectedVehicleId, "serviceEntries", entry.id);
      const { id: _id, ...restoreData } = entry;
      void _id;
      deleteDocumentNonBlocking(docRef);
      toast({
        title: "RECORD DELETED",
        description: `${entry.serviceType} (${entry.date}) removed.`,
        action: {
          label: "UNDO",
          onClick: () => setDocumentNonBlocking(docRef, restoreData, { merge: true }),
        },
      });
    },
    [user, firestore, selectedVehicleId, toast]
  );

  return {
    serviceEntries,
    sortedServiceEntries,
    handleAddServiceLog,
    handleUpdateServiceLog,
    handleDeleteServiceLog,
  };
}
