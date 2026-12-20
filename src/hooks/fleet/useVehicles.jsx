import { useState, useMemo, useCallback } from "react";
import {
  useCollection,
  useMemoFirebase,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
} from "@/firebase";
import { collection, doc, serverTimestamp } from "firebase/firestore";

export function useVehicles({ user, firestore, toast, handleCloseNewVehicle }) {
  const [selectedId, setSelectedId] = useState(null);

  const vehiclesQuery = useMemoFirebase(() => {
    if (!firestore || !user) return null;
    return collection(firestore, "userProfiles", user.uid, "vehicles");
  }, [firestore, user?.uid]);

  const { data: vehiclesData } = useCollection(vehiclesQuery);
  const vehicles = useMemo(() => vehiclesData || [], [vehiclesData]);

  // Derive effective selection so we never cascade renders via setState-in-effect
  const selectedVehicle = useMemo(() => {
    if (vehicles.length === 0) return null;
    return vehicles.find((v) => v.id === selectedId) ?? vehicles[0];
  }, [vehicles, selectedId]);

  const selectedVehicleId = selectedVehicle?.id ?? null;

  const handleSelectVehicle = useCallback((id) => setSelectedId(id), []);

  const parseVehicleForm = useCallback((form) => {
    const fd = new FormData(form);
    const make = String(fd.get("make") ?? "").trim().slice(0, 50);
    const model = String(fd.get("model") ?? "").trim().slice(0, 50);
    const year = parseInt(fd.get("year"), 10);
    const name = String(fd.get("name") ?? "").trim().slice(0, 80);

    if (!make || !model) {
      toast({ variant: "destructive", title: "Missing Fields", description: "Make and model are required." });
      return null;
    }
    if (!Number.isFinite(year) || year < 1900 || year > new Date().getFullYear() + 2) {
      toast({ variant: "destructive", title: "Invalid Year", description: "Enter a valid vehicle year." });
      return null;
    }
    return { make, model, year, name: name || `${year} ${make} ${model}` };
  }, [toast]);

  const handleAddVehicle = useCallback(
    (e) => {
      e.preventDefault();
      if (!user || !firestore) return;
      const parsed = parseVehicleForm(e.currentTarget);
      if (!parsed) return;

      const vehicleRef = doc(collection(firestore, "userProfiles", user.uid, "vehicles"));
      const vehicleId = vehicleRef.id;
      const newVehicle = { id: vehicleId, ...parsed };
      setDocumentNonBlocking(vehicleRef, { ...newVehicle, createdAt: serverTimestamp() }, { merge: true });
      setSelectedId(vehicleId);
      handleCloseNewVehicle();
      e.currentTarget.reset();
      toast({ title: "SHIP REGISTERED", description: "Vessel signal locked in." });
    },
    [user, firestore, parseVehicleForm, toast, handleCloseNewVehicle]
  );

  const handleUpdateVehicle = useCallback(
    (vehicleId, e) => {
      e.preventDefault();
      if (!user || !firestore || !vehicleId) return;
      const parsed = parseVehicleForm(e.currentTarget);
      if (!parsed) return;

      const vehicleRef = doc(firestore, "userProfiles", user.uid, "vehicles", vehicleId);
      updateDocumentNonBlocking(vehicleRef, parsed);
      handleCloseNewVehicle();
      toast({ title: "VESSEL UPDATED", description: "Changes saved." });
    },
    [user, firestore, parseVehicleForm, toast, handleCloseNewVehicle]
  );

  const handleDeleteVehicle = useCallback(
    (vehicle) => {
      if (!user || !firestore || !vehicle?.id) return;
      const vehicleRef = doc(firestore, "userProfiles", user.uid, "vehicles", vehicle.id);
      const snapshot = { ...vehicle };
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
            setDocumentNonBlocking(vehicleRef, snapshot, { merge: true });
            setSelectedId(vehicle.id);
          },
        },
      });
    },
    [user, firestore, selectedVehicleId, vehicles, toast]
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
