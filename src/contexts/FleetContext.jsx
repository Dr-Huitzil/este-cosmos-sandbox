import { useMemo, useEffect } from "react";
import { useFirestore, useUser, errorEmitter } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { useModal, useTheme } from "@/contexts/ui/contexts";
import { FleetContext } from "./useFleet";

import { useVehicles } from "@/hooks/fleet/useVehicles";
import { useFuel } from "@/hooks/fleet/useFuel";
import { useService } from "@/hooks/fleet/useService";
import { useTires } from "@/hooks/fleet/useTires";
import { useReclaim } from "@/hooks/fleet/useReclaim";
import { useMaintenanceItems } from "@/hooks/fleet/useMaintenanceItems";

export function FleetProvider({ children }) {
  const { toast } = useToast();
  const { user } = useUser();
  const firestore = useFirestore();
  const { closeModal } = useModal();
  const { unitSystem } = useTheme();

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
    handleUpdateVehicleSpecs,
    handleDeleteVehicle,
  } = useVehicles({ user, firestore, toast, unitSystem, onCloseModal: closeModal });

  const {
    fuelEntries,
    sortedFuelEntries,
    handleAddFuelLog,
    handleUpdateFuelLog,
    handleDeleteFuelLog,
    handleMigrateMPG,
  } = useFuel({ user, firestore, toast, selectedVehicleId, unitSystem, onCloseModal: closeModal });

  const {
    serviceEntries,
    sortedServiceEntries,
    handleAddServiceLog,
    handleUpdateServiceLog,
    handleDeleteServiceLog,
  } = useService({
    user,
    firestore,
    toast,
    selectedVehicleId,
    unitSystem,
    onCloseModal: closeModal,
  });

  const {
    tireEntries,
    sortedTireEntries,
    handleAddTireLog,
    handleUpdateTireLog,
    handleDeleteTireLog,
  } = useTires({
    user,
    firestore,
    toast,
    selectedVehicleId,
    unitSystem,
    onCloseModal: closeModal,
  });

  const {
    reclaimEntries,
    sortedReclaimEntries,
    handleAddReclaim,
    handleUpdateReclaim,
    handleDeleteReclaim,
  } = useReclaim({ user, firestore, toast, selectedVehicleId, onCloseModal: closeModal });

  const {
    maintenanceItems,
    sortedMaintenanceItems,
    handleAddMaintenanceItem,
    handleUpdateMaintenanceItem,
    handleDeleteMaintenanceItem,
  } = useMaintenanceItems({
    user,
    firestore,
    toast,
    selectedVehicleId,
    unitSystem,
    onCloseModal: closeModal,
  });

  const contextValue = useMemo(
    () => ({
      selectedVehicleId,
      vehicles,
      fuelEntries,
      serviceEntries,
      tireEntries,
      reclaimEntries,
      maintenanceItems,
      selectedVehicle,
      sortedFuelEntries,
      sortedServiceEntries,
      sortedTireEntries,
      sortedReclaimEntries,
      sortedMaintenanceItems,
      handleSelectVehicle,
      handleAddVehicle,
      handleUpdateVehicle,
      handleUpdateVehicleSpecs,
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
      handleAddMaintenanceItem,
      handleUpdateMaintenanceItem,
      handleDeleteMaintenanceItem,
      handleMigrateMPG,
    }),
    [
      selectedVehicleId,
      vehicles,
      fuelEntries,
      serviceEntries,
      tireEntries,
      reclaimEntries,
      maintenanceItems,
      selectedVehicle,
      sortedFuelEntries,
      sortedServiceEntries,
      sortedTireEntries,
      sortedReclaimEntries,
      sortedMaintenanceItems,
      handleSelectVehicle,
      handleAddVehicle,
      handleUpdateVehicle,
      handleUpdateVehicleSpecs,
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
      handleAddMaintenanceItem,
      handleUpdateMaintenanceItem,
      handleDeleteMaintenanceItem,
      handleMigrateMPG,
    ],
  );

  return <FleetContext value={contextValue}>{children}</FleetContext>;
}
