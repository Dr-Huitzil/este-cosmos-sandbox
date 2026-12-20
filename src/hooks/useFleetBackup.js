import { useState, useCallback } from "react";
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { getLocalDateString } from "@/util/fuel-utils";
import { STORAGE_SCHEMA_VERSION } from "@/util/storage";

const SUBCOLLECTIONS = [
  "fuelEntries",
  "serviceEntries",
  "tirePressureEntries",
  "reclaimEntries",
];

const MAX_BATCH_WRITES = 500;

async function commitWritesInChunks(firestore, operations) {
  for (let i = 0; i < operations.length; i += MAX_BATCH_WRITES) {
    const batch = writeBatch(firestore);
    for (const op of operations.slice(i, i + MAX_BATCH_WRITES)) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
}

/**
 * Provides JSON export and batched Firestore import for all user vehicles and subcollections.
 */
export function useFleetBackup({ user, firestore, vehicles, toast }) {
  const [isTransferring, setIsTransferring] = useState(false);

  const exportBackup = useCallback(async () => {
    if (!user || !firestore) return;
    setIsTransferring(true);
    try {
      const exportedVehicles = [];
      for (const v of vehicles) {
        const subData = {};
        for (const sub of SUBCOLLECTIONS) {
          const snap = await getDocs(
            collection(firestore, "userProfiles", user.uid, "vehicles", v.id, sub),
          );
          subData[sub] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        }
        exportedVehicles.push({ ...v, ...subData });
      }

      const payload = {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        vehicles: exportedVehicles,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `este-cosmos-backup-${getLocalDateString()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({
        title: "EXPORT COMPLETE",
        description: `Exported ${exportedVehicles.length} vehicle(s).`,
      });
    } catch (err) {
      console.error("[Export]", err);
      toast({
        variant: "destructive",
        title: "EXPORT FAILED",
        description: "Unable to export fleet backup.",
      });
    } finally {
      setIsTransferring(false);
    }
  }, [user, firestore, vehicles, toast]);

  const importBackup = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !user || !firestore) return;
      setIsTransferring(true);
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || !Array.isArray(parsed.vehicles)) {
          throw new Error("Invalid backup format.");
        }

        const operations = [];
        for (const rawVehicle of parsed.vehicles) {
          if (!rawVehicle?.id) continue;
          const {
            fuelEntries = [],
            serviceEntries = [],
            tirePressureEntries = [],
            reclaimEntries = [],
            ...vehicleDoc
          } = rawVehicle;

          operations.push({
            ref: doc(firestore, "userProfiles", user.uid, "vehicles", vehicleDoc.id),
            data: vehicleDoc,
          });

          const collections = {
            fuelEntries,
            serviceEntries,
            tirePressureEntries,
            reclaimEntries,
          };
          for (const [subName, items] of Object.entries(collections)) {
            if (!Array.isArray(items)) continue;
            for (const item of items) {
              if (!item?.id) continue;
              const { id: itemId, ...itemData } = item;
              operations.push({
                ref: doc(
                  firestore,
                  "userProfiles",
                  user.uid,
                  "vehicles",
                  vehicleDoc.id,
                  subName,
                  itemId,
                ),
                data: itemData,
              });
            }
          }
        }

        await commitWritesInChunks(firestore, operations);

        toast({
          title: "IMPORT COMPLETE",
          description: `Synced ${operations.length} record(s) from backup.`,
        });
      } catch (err) {
        console.error("[Import]", err);
        toast({
          variant: "destructive",
          title: "IMPORT FAILED",
          description: err?.message || "Could not parse backup file.",
        });
      } finally {
        setIsTransferring(false);
      }
    },
    [user, firestore, toast],
  );

  return { isTransferring, exportBackup, importBackup };
}
