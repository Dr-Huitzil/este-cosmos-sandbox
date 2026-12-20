import { useState, useMemo, useCallback } from "react";
import { collection, doc, serverTimestamp } from "firebase/firestore";
import {
  useCollection,
  useMemoFirebase,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
} from "@/firebase";

export function useVehicles({ user, firestore, toast, onCloseModal }) {
  const [selectedId, setSelectedId] = useState(null);
  const userId = user?.uid;

  const vehiclesQuery = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return collection(firestore, "userProfiles", userId, "vehicles");
  }, [firestore, userId]);

  const { data: vehiclesData } = useCollection(vehiclesQuery);
  const vehicles = useMemo(() => vehiclesData || [], [vehiclesData]);

  // Derive effective selection so we never cascade renders via setState-in-effect
  const selectedVehicle = useMemo(() => {
    if (vehicles.length === 0) return null;
    return vehicles.find((v) => v.id === selectedId) ?? vehicles[0];
  }, [vehicles, selectedId]);

  const selectedVehicleId = selectedVehicle?.id ?? null;

  const handleSelectVehicle = useCallback((id) => setSelectedId(id), []);

  const parseVehicleForm = useCallback(
    (form) => {
      const fd = new FormData(form);
      const make = String(fd.get("make") ?? "").trim().slice(0, 50);
      const model = String(fd.get("model") ?? "").trim().slice(0, 50);
      const year = parseInt(fd.get("year"), 10);
      const name = String(fd.get("name") ?? "").trim().slice(0, 80);

      if (!make || !model) {
        toast({
          variant: "destructive",
          title: "Missing Fields",
          description: "Make and model are required.",
        });
        return null;
      }
      if (!Number.isFinite(year) || year < 1900 || year > new Date().getFullYear() + 2) {
        toast({
          variant: "destructive",
          title: "Invalid Year",
          description: "Enter a valid vehicle year.",
        });
        return null;
      }
      return { make, model, year, name: name || `${year} ${make} ${model}` };
    },
    [toast],
  );

  const handleAddVehicle = useCallback(
    (e) => {
      e.preventDefault();
      if (!userId || !firestore) return;
      const parsed = parseVehicleForm(e.currentTarget);
      if (!parsed) return;

      const vehicleRef = doc(collection(firestore, "userProfiles", userId, "vehicles"));
      const vehicleId = vehicleRef.id;
      setDocumentNonBlocking(
        vehicleRef,
        { id: vehicleId, ...parsed, createdAt: serverTimestamp() },
        { merge: true },
      );
      setSelectedId(vehicleId);
      onCloseModal?.();
      e.currentTarget.reset();
      toast({ title: "SHIP REGISTERED", description: "Vessel signal locked in." });
    },
    [userId, firestore, parseVehicleForm, toast, onCloseModal],
  );

  const handleUpdateVehicle = useCallback(
    (vehicleId, e) => {
      e.preventDefault();
      if (!userId || !firestore || !vehicleId) return;
      const parsed = parseVehicleForm(e.currentTarget);
      if (!parsed) return;

      const vehicleRef = doc(firestore, "userProfiles", userId, "vehicles", vehicleId);
      updateDocumentNonBlocking(vehicleRef, parsed);
      onCloseModal?.();
      toast({ title: "VESSEL UPDATED", description: "Changes saved." });
    },
    [userId, firestore, parseVehicleForm, toast, onCloseModal],
  );

  const handleDeleteVehicle = useCallback(
    (vehicle) => {
      if (!userId || !firestore || !vehicle?.id) return;
      const vehicleRef = doc(firestore, "userProfiles", userId, "vehicles", vehicle.id);
      const { id: _id, ...restoreData } = vehicle;
      void _id;
      deleteDocumentNonBlocking(vehicleRef);
      if (selectedVehicleId === vehicle.id) {
        const next = vehicles.find((v) => v.id !== vehicle.id);
        setSelectedId(next ? next.id : null);
      }
      toast({
        title: "VESSEL REMOVED",
        description: `${vehicle.name || "Vehicle"} removed from hangar.`,
        action: {
          label: "UNDO",
          onClick: () => {
            setDocumentNonBlocking(vehicleRef, restoreData, { merge: true });
            setSelectedId(vehicle.id);
          },
        },
      });
    },
    [userId, firestore, selectedVehicleId, vehicles, toast],
  );

  return {
    selectedVehicleId,
    selectedVehicle,
    vehicles,
    handleSelectVehicle,
    handleAddVehicle,
    handleUpdateVehicle,
    handleDeleteVehicle,
  };
}
