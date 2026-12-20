import React, { createContext, useContext, useState, useCallback } from "react";
import { useFirestore, useUser } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { useUI } from "./UIContext";

import { useVehicles } from "../hooks/fleet/useVehicles";
import { useFuel } from "../hooks/fleet/useFuel";
import { useService } from "../hooks/fleet/useService";
import { useTires } from "../hooks/fleet/useTires";
import { useReclaim } from "../hooks/fleet/useReclaim";

const FleetContext = createContext(null);

export function FleetProvider({ children }) {
  const { toast } = useToast();
  const { user } = useUser();
  const firestore = useFirestore();
  
  const { 
    handleCloseNewVehicle, 
    handleCloseFuelLog, 
    handleCloseServiceLog, 
    handleCloseTireLog, 
    handleCloseReclaim 
  } = useUI();

  const [isFull, setIsFull] = useState(true);
  const [isReimbursable, setIsReimbursable] = useState(false);

  const handleIsFull = useCallback((e) => setIsFull(e.target.checked), []);
  const handleIsReimbursable = useCallback((e) => setIsReimbursable(e.target.checked), []);

  const {
    selectedVehicleId,
    selectedVehicle,
    vehicles,
    handleSelectVehicle,
    handleAddVehicle,
    handleUpdateVehicle,
    handleDeleteVehicle,
  } = useVehicles({ user, firestore, toast, handleCloseNewVehicle });

  const {
    fuelEntries,
    sortedFuelEntries,
    handleAddFuelLog,
    handleUpdateFuelLog,
    handleDeleteFuelLog,
    handleMigrateMPG,
  } = useFuel({ user, firestore, toast, selectedVehicleId, isFull, handleCloseFuelLog });

  const {
    serviceEntries,
    sortedServiceEntries,
    handleAddServiceLog,
    handleUpdateServiceLog,
    handleDeleteServiceLog,
  } = useService({ user, firestore, toast, selectedVehicleId, isReimbursable, handleCloseServiceLog });

  const {
    tireEntries,
    sortedTireEntries,
    handleAddTireLog,
    handleUpdateTireLog,
    handleDeleteTireLog,
  } = useTires({ user, firestore, toast, selectedVehicleId, handleCloseTireLog });

  const {
    reclaimEntries,
    handleAddReclaim,
    handleUpdateReclaim,
    handleDeleteReclaim,
  } = useReclaim({ user, firestore, toast, selectedVehicleId, handleCloseReclaim });

  const contextValue = React.useMemo(() => ({
    selectedVehicleId, vehicles, fuelEntries, serviceEntries, tireEntries, reclaimEntries,
    selectedVehicle, sortedFuelEntries, sortedServiceEntries, sortedTireEntries,
    isFull, isReimbursable, setIsFull, setIsReimbursable, handleSelectVehicle, handleIsFull, handleIsReimbursable,
    handleAddVehicle, handleUpdateVehicle, handleDeleteVehicle,
    handleAddFuelLog, handleUpdateFuelLog, handleDeleteFuelLog,
    handleAddServiceLog, handleUpdateServiceLog, handleDeleteServiceLog,
    handleAddTireLog, handleUpdateTireLog, handleDeleteTireLog,
    handleAddReclaim, handleUpdateReclaim, handleDeleteReclaim,
    handleMigrateMPG
  }), [
    selectedVehicleId, vehicles, fuelEntries, serviceEntries, tireEntries, reclaimEntries,
    selectedVehicle, sortedFuelEntries, sortedServiceEntries, sortedTireEntries,
    isFull, isReimbursable, handleSelectVehicle, handleIsFull, handleIsReimbursable,
    handleAddVehicle, handleUpdateVehicle, handleDeleteVehicle,
    handleAddFuelLog, handleUpdateFuelLog, handleDeleteFuelLog,
    handleAddServiceLog, handleUpdateServiceLog, handleDeleteServiceLog,
    handleAddTireLog, handleUpdateTireLog, handleDeleteTireLog,
    handleAddReclaim, handleUpdateReclaim, handleDeleteReclaim,
    handleMigrateMPG
  ]);

  return <FleetContext.Provider value={contextValue}>{children}</FleetContext.Provider>;
}

export const useFleet = () => useContext(FleetContext);
