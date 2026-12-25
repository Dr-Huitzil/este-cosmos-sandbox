import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { collection, doc, getDocs, serverTimestamp, writeBatch } from "firebase/firestore";
import {
  useCollection,
  useMemoFirebase,
  setDocumentNonBlocking,
  updateDocumentNonBlocking,
  deleteDocumentNonBlocking,
} from "@/firebase";
import {
  DEFAULT_LOW_TIRE_PSI,
  DEFAULT_OIL_INTERVAL_MILES,
  DEFAULT_TIRE_ROTATION_INTERVAL_MILES,
  VEHICLE_SPEC_FIELDS,
} from "@/util/constants";
import {
  distanceToCanonicalMiles,
  pressureToCanonicalPsi,
  volumeToCanonicalGallons,
} from "@/util/units";
import { trackEvent } from "@/util/analytics";

const SUBCOLLECTIONS = [
  "fuelEntries",
  "serviceEntries",
  "tirePressureEntries",
  "reclaimEntries",
  "maintenanceItems",
];
const MAX_BATCH_WRITES = 500;
const UNDO_TOAST_DURATION_MS = 5000;
const CASCADE_DELETE_DELAY_MS = 5500;

async function deleteSubcollectionsForVehicle(firestore, userId, vehicleId) {
  const snaps = await Promise.all(
    SUBCOLLECTIONS.map((sub) =>
      getDocs(collection(firestore, "userProfiles", userId, "vehicles", vehicleId, sub)),
    ),
  );
  const refs = snaps.flatMap((snap) => snap.docs.map((d) => d.ref));
  for (let i = 0; i < refs.length; i += MAX_BATCH_WRITES) {
    const batch = writeBatch(firestore);
    for (const ref of refs.slice(i, i + MAX_BATCH_WRITES)) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

export function useVehicles({ user, firestore, toast, unitSystem = "imperial", onCloseModal }) {
  const [selectedId, setSelectedId] = useState(null);
  const pendingDeletesRef = useRef(new Map());
  const userId = user?.uid;

  useEffect(() => {
    const timers = pendingDeletesRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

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
      const rawOil = String(fd.get("oilIntervalMiles") ?? "").trim();
      const rawRotation = String(fd.get("tireRotationIntervalMiles") ?? "").trim();
      const rawPsi = String(fd.get("targetPsi") ?? "").trim();
      const rawTank = String(fd.get("tankCapacity") ?? "").trim();
      const fuelType = String(fd.get("fuelType") ?? "").trim().slice(0, 40);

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

      const oilIntervalMiles = rawOil
        ? distanceToCanonicalMiles(parseFloat(rawOil), unitSystem)
        : DEFAULT_OIL_INTERVAL_MILES;
      if (!Number.isFinite(oilIntervalMiles) || oilIntervalMiles < 500 || oilIntervalMiles > 100_000) {
        toast({
          variant: "destructive",
          title: "Invalid Oil Interval",
          description: "Oil interval must correspond to 500–100,000 miles.",
        });
        return null;
      }

      const tireRotationIntervalMiles = rawRotation
        ? distanceToCanonicalMiles(parseFloat(rawRotation), unitSystem)
        : DEFAULT_TIRE_ROTATION_INTERVAL_MILES;
      if (
        !Number.isFinite(tireRotationIntervalMiles) ||
        tireRotationIntervalMiles < 500 ||
        tireRotationIntervalMiles > 100_000
      ) {
        toast({
          variant: "destructive",
          title: "Invalid Rotation Interval",
          description: "Tire rotation interval must correspond to 500–100,000 miles.",
        });
        return null;
      }

      const targetPsi = rawPsi
        ? pressureToCanonicalPsi(parseFloat(rawPsi), unitSystem)
        : DEFAULT_LOW_TIRE_PSI;
      if (!Number.isFinite(targetPsi) || targetPsi < 10 || targetPsi > 150) {
        toast({
          variant: "destructive",
          title: "Invalid Tire Alert Pressure",
          description: "Low tire threshold must correspond to 10–150 PSI.",
        });
        return null;
      }

      let tankCapacity = null;
      if (rawTank) {
        tankCapacity = volumeToCanonicalGallons(parseFloat(rawTank), unitSystem);
        if (!Number.isFinite(tankCapacity) || tankCapacity <= 0 || tankCapacity > 500) {
          toast({
            variant: "destructive",
            title: "Invalid Tank Capacity",
            description: "Tank capacity must correspond to 0.1–500 gallons.",
          });
          return null;
        }
      }

      return {
        make,
        model,
        year,
        name: name || `${year} ${make} ${model}`,
        oilIntervalMiles,
        tireRotationIntervalMiles,
        targetPsi,
        tankCapacity,
        fuelType,
      };
    },
    [toast, unitSystem],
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
      toast({ title: "VEHICLE REGISTERED", description: "Added to your garage." });
      trackEvent("vehicle_enlisted");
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
      toast({ title: "VEHICLE UPDATED", description: "Changes saved." });
    },
    [userId, firestore, parseVehicleForm, toast, onCloseModal],
  );

  const handleUpdateVehicleSpecs = useCallback(
    (vehicleId, e) => {
      e.preventDefault();
      if (!userId || !firestore || !vehicleId) return;
      const fd = new FormData(e.currentTarget);
      const updates = {};
      for (const field of VEHICLE_SPEC_FIELDS) {
        updates[field.key] = String(fd.get(field.key) ?? "")
          .trim()
          .slice(0, field.maxLength);
      }

      const vehicleRef = doc(firestore, "userProfiles", userId, "vehicles", vehicleId);
      updateDocumentNonBlocking(vehicleRef, updates);
      onCloseModal?.();
      toast({ title: "VEHICLE INFO SAVED", description: "Reference specs updated." });
    },
    [userId, firestore, toast, onCloseModal],
  );

  const handleDeleteVehicle = useCallback(
    (vehicle) => {
      if (!userId || !firestore || !vehicle?.id) return;
      const vehicleRef = doc(firestore, "userProfiles", userId, "vehicles", vehicle.id);
      const { id: _id, ...restoreData } = vehicle;
      void _id;

      // Cancel any prior pending cleanup for this vehicle
      const existingTimer = pendingDeletesRef.current.get(vehicle.id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        pendingDeletesRef.current.delete(vehicle.id);
      }

      deleteDocumentNonBlocking(vehicleRef);
      if (selectedVehicleId === vehicle.id) {
        const next = vehicles.find((v) => v.id !== vehicle.id);
        setSelectedId(next ? next.id : null);
      }

      // Defer subcollection cleanup until after the undo toast expires
      const timer = setTimeout(() => {
        pendingDeletesRef.current.delete(vehicle.id);
        deleteSubcollectionsForVehicle(firestore, userId, vehicle.id).catch((err) => {
          console.error("[Vehicle Cleanup] Failed to remove subcollections:", err);
        });
      }, CASCADE_DELETE_DELAY_MS);
      pendingDeletesRef.current.set(vehicle.id, timer);

      toast({
        title: "VEHICLE REMOVED",
        description: `${vehicle.name || "Vehicle"} removed from garage.`,
        duration: UNDO_TOAST_DURATION_MS,
        action: {
          label: "UNDO",
          onClick: () => {
            const pending = pendingDeletesRef.current.get(vehicle.id);
            if (pending) {
              clearTimeout(pending);
              pendingDeletesRef.current.delete(vehicle.id);
            }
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
    handleUpdateVehicleSpecs,
    handleDeleteVehicle,
  };
}
