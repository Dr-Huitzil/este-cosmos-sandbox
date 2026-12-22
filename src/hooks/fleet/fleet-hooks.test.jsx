import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const addDocumentNonBlocking = vi.fn();
const deleteDocumentNonBlocking = vi.fn();
const setDocumentNonBlocking = vi.fn();
const updateDocumentNonBlocking = vi.fn();
const getDocsMock = vi.fn(async () => ({ docs: [] }));
const batchCommitMock = vi.fn(async () => {});
const batchDeleteMock = vi.fn();

vi.mock("firebase/firestore", () => ({
  collection: (...args) => ({ type: "col", path: args.slice(1).join("/") }),
  doc: (...args) => ({ type: "doc", id: args[args.length - 1] || "new-id", path: args.slice(1).join("/") }),
  serverTimestamp: () => "TS",
  getDocs: (...args) => getDocsMock(...args),
  writeBatch: () => ({ delete: batchDeleteMock, update: vi.fn(), commit: batchCommitMock }),
}));

vi.mock("@/firebase", () => ({
  useCollection: () => ({ data: [{ id: "v1", name: "Daily", make: "Toyota", model: "Camry", year: 2022 }] }),
  useMemoFirebase: (fn) => fn(),
  addDocumentNonBlocking: (...args) => addDocumentNonBlocking(...args),
  setDocumentNonBlocking: (...args) => setDocumentNonBlocking(...args),
  updateDocumentNonBlocking: (...args) => updateDocumentNonBlocking(...args),
  deleteDocumentNonBlocking: (...args) => deleteDocumentNonBlocking(...args),
}));

import { useVehicles } from "./useVehicles";
import { useFuel } from "./useFuel";

describe("useVehicles deferred cascade delete", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    deleteDocumentNonBlocking.mockClear();
    setDocumentNonBlocking.mockClear();
    getDocsMock.mockClear();
    batchCommitMock.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("cancels subcollection deletion when Undo is clicked", async () => {
    const toast = vi.fn();
    const { result } = renderHook(() =>
      useVehicles({ user: { uid: "u1" }, firestore: {}, toast, onCloseModal: vi.fn() }),
    );

    act(() => {
      result.current.handleDeleteVehicle({ id: "v1", name: "Daily", make: "Toyota", model: "Camry", year: 2022 });
    });

    expect(deleteDocumentNonBlocking).toHaveBeenCalledTimes(1);
    const toastArg = toast.mock.calls[0][0];

    act(() => {
      toastArg.action.onClick();
    });

    expect(setDocumentNonBlocking).toHaveBeenCalledTimes(1);
    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(getDocsMock).not.toHaveBeenCalled();
  });

  it("cleans up subcollections after the undo window expires", async () => {
    const toast = vi.fn();
    const { result } = renderHook(() =>
      useVehicles({ user: { uid: "u1" }, firestore: {}, toast, onCloseModal: vi.fn() }),
    );

    act(() => {
      result.current.handleDeleteVehicle({ id: "v1", name: "Daily", make: "Toyota", model: "Camry", year: 2022 });
    });

    await act(async () => {
      vi.advanceTimersByTime(6000);
    });
    expect(getDocsMock).toHaveBeenCalledTimes(5); // fuel, service, tires, reclaim, maintenanceItems
  });
});

describe("useFuel add entry Firestore safety", () => {
  beforeEach(() => {
    addDocumentNonBlocking.mockClear();
    updateDocumentNonBlocking.mockClear();
  });

  it("submits a new fuel entry without undefined fields and closes the modal", () => {
    const toast = vi.fn();
    const onCloseModal = vi.fn();
    const { result } = renderHook(() =>
      useFuel({
        user: { uid: "u1" },
        firestore: {},
        toast,
        selectedVehicleId: "v1",
        onCloseModal,
      }),
    );

    const form = document.createElement("form");
    const fields = {
      day: "2026-12-22",
      odometer: "190040",
      quantity: "10.48",
      totalPrice: "56.07",
      gasStation: "Fastrip",
      notes: "",
      isFull: "on",
    };
    for (const [name, value] of Object.entries(fields)) {
      const input = document.createElement("input");
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }

    act(() => {
      result.current.handleAddFuelLog({
        preventDefault: vi.fn(),
        currentTarget: form,
      });
    });

    expect(addDocumentNonBlocking).toHaveBeenCalledTimes(1);
    const payload = addDocumentNonBlocking.mock.calls[0][1];
    expect("id" in payload).toBe(false);
    for (const val of Object.values(payload)) {
      expect(val).not.toBeUndefined();
    }
    expect(onCloseModal).toHaveBeenCalledTimes(1);
  });
});
