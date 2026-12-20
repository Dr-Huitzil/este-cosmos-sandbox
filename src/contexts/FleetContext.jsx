import { useMemo, useEffect } from "react";
import { useFirestore, useUser, errorEmitter } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { useModal } from "@/contexts/ui/contexts";
import { FleetContext } from "./useFleet";

import { useVehicles } from "@/hooks/fleet/useVehicles";
import { useFuel } from "@/hooks/fleet/useFuel";
import { useService } from "@/hooks/fleet/useService";
import { useTires } from "@/hooks/fleet/useTires";
import { useReclaim } from "@/hooks/fleet/useReclaim";

export function FleetProvider({ children }) {
  const { toast } = useToast();
  const { user } = useUser();
  const firestore = useFirestore();
  const { closeModal } = useModal();

  // Global Firestore error listener
  useEffect(() => {
    const handlePermissionError = (err) => {
      console.error("[Firestore] Permission / write error:", err);
      toast({
        variant: "destructive",
        title: "FIRESTORE ERROR",
        description:
          err?.message || "A database operation failed. Check your connection or permissions.",
      });
    };
    errorEmitter.on("permission-error", handlePermissionError);
    return () => errorEmitter.off("permission-error", handlePermissionError);
  }, [toast]);

  const {
    selectedVehicleId,
    selectedVehicle,
    vehicles,
    handleSelectVehicle,
    handleAddVehicle,
    handleUpdateVehicle,
    handleDeleteVehicle,
  } = useVehicles({ user, firestore, toast, onCloseModal: closeModal });

  const {
    fuelEntries,
    sortedFuelEntries,
    handleAddFuelLog,
    handleUpdateFuelLog,
    handleDeleteFuelLog,
    handleMigrateMPG,
  } = useFuel({ user, firestore, toast, selectedVehicleId, onCloseModal: closeModal });

  const {
    serviceEntries,
    sortedServiceEntries,
    handleAddServiceLog,
    handleUpdateServiceLog,
    handleDeleteServiceLog,
  } = useService({ user, firestore, toast, selectedVehicleId, onCloseModal: closeModal });

  const {
    tireEntries,
    sortedTireEntries,
    handleAddTireLog,
    handleUpdateTireLog,
    handleDeleteTireLog,
  } = useTires({ user, firestore, toast, selectedVehicleId, onCloseModal: closeModal });

  const {
    reclaimEntries,
    sortedReclaimEntries,
    handleAddReclaim,
    handleUpdateReclaim,
    handleDeleteReclaim,
  } = useReclaim({ user, firestore, toast, selectedVehicleId, onCloseModal: closeModal });

  const contextValue = useMemo(
    () => ({
      selectedVehicleId,
      vehicles,
      fuelEntries,
      serviceEntries,
      tireEntries,
      reclaimEntries,
      selectedVehicle,
      sortedFuelEntries,
      sortedServiceEntries,
      sortedTireEntries,
      sortedReclaimEntries,
      handleSelectVehicle,
      handleAddVehicle,
      handleUpdateVehicle,
      handleDeleteVehicle,
      handleAddFuelLog,
      handleUpdateFuelLog,
      handleDeleteFuelLog,
      handleAddServiceLog,
      handleUpdateServiceLog,
      handleDeleteServiceLog,
      handleAddTireLog,
      handleUpdateTireLog,
      handleDeleteTireLog,
      handleAddReclaim,
      handleUpdateReclaim,
      handleDeleteReclaim,
      handleMigrateMPG,
    }),
    [
      selectedVehicleId,
      vehicles,
      fuelEntries,
      serviceEntries,
      tireEntries,
      reclaimEntries,
      selectedVehicle,
      sortedFuelEntries,
      sortedServiceEntries,
      sortedTireEntries,
      sortedReclaimEntries,
      handleSelectVehicle,
      handleAddVehicle,
      handleUpdateVehicle,
      handleDeleteVehicle,
      handleAddFuelLog,
      handleUpdateFuelLog,
      handleDeleteFuelLog,
      handleAddServiceLog,
      handleUpdateServiceLog,
      handleDeleteServiceLog,
      handleAddTireLog,
      handleUpdateTireLog,
      handleDeleteTireLog,
      handleAddReclaim,
      handleUpdateReclaim,
      handleDeleteReclaim,
      handleMigrateMPG,
    ],
  );

  return <FleetContext value={contextValue}>{children}</FleetContext>;
}
