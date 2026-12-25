import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { DashboardView } from "./dashboardView";
import { VehicleSpecsModal } from "@/EsteCosmos/modals/vehicleSpecsModal";

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

const openModalMock = vi.fn();
const closeModalMock = vi.fn();
const handleUpdateVehicleSpecsMock = vi.fn((_id, e) => e.preventDefault());

let mockVehicle = {
  id: "v1",
  name: "Daily Driver",
  make: "Toyota",
  model: "Camry",
  year: 2022,
};
let mockAlerts = [];

vi.mock("@/contexts/ui/contexts", () => ({
  useNavigation: () => ({ activeTab: "fuel", setActiveTab: vi.fn() }),
  useModal: () => ({
    activeModal: { type: "specs", entry: mockVehicle },
    openModal: openModalMock,
    closeModal: closeModalMock,
  }),
  useTheme: () => ({ unitSystem: "imperial" }),
}));

vi.mock("@/contexts/useFleet", () => ({
  useFleet: () => ({
    vehicles: [mockVehicle],
    selectedVehicleId: mockVehicle.id,
    selectedVehicle: mockVehicle,
    sortedFuelEntries: [],
    sortedServiceEntries: [],
    sortedTireEntries: [],
    sortedMaintenanceItems: [],
    handleSelectVehicle: vi.fn(),
    handleDeleteMaintenanceItem: vi.fn(),
    handleUpdateVehicleSpecs: handleUpdateVehicleSpecsMock,
  }),
}));

vi.mock("@/contexts/useAnalytics", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAnalytics: () => ({
      alerts: mockAlerts,
      oilHealth: 100,
      tireHealth: 100,
      oilRemainingMiles: 5000,
      tireRemainingMiles: 7500,
      currentOdometer: null,
      lowTirePsi: 32,
      mlDiagnostics: null,
    }),
  };
});

describe("DashboardView Vehicle Info section & VehicleSpecsModal", () => {
  beforeEach(() => {
    openModalMock.mockClear();
    handleUpdateVehicleSpecsMock.mockClear();
    mockAlerts = [];
    mockVehicle = {
      id: "v1",
      name: "Daily Driver",
      make: "Toyota",
      model: "Camry",
      year: 2022,
    };
  });

  it("shows empty state and opens specs modal on + ADD click", () => {
    render(<DashboardView />);
    expect(screen.getByText("VEHICLE INFO")).toBeInTheDocument();
    expect(screen.getByText(/Save oil type, oil filter #/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add vehicle info" }));
    expect(openModalMock).toHaveBeenCalledWith("specs", mockVehicle);
  });

  it("renders populated oil type, oil filter number, and notes", () => {
    mockVehicle = {
      ...mockVehicle,
      oilType: "0W-16 Full Synthetic",
      oilFilterNumber: "90915-YZZN1",
      vehicleNotes: "Torque drain plug to 27 ft-lbs",
    };

    render(<DashboardView />);
    expect(screen.getByText("0W-16 Full Synthetic")).toBeInTheDocument();
    expect(screen.getByText("90915-YZZN1")).toBeInTheDocument();
    expect(screen.getByText("Torque drain plug to 27 ft-lbs")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit vehicle info" })).toBeInTheDocument();
  });

  it("pre-populates VehicleSpecsModal and submits updates", () => {
    mockVehicle = {
      ...mockVehicle,
      oilType: "0W-16 Full Synthetic",
      oilFilterNumber: "90915-YZZN1",
    };

    render(<VehicleSpecsModal />);
    expect(screen.getByLabelText("OIL TYPE")).toHaveValue("0W-16 Full Synthetic");
    expect(screen.getByLabelText("OIL FILTER #")).toHaveValue("90915-YZZN1");

    fireEvent.submit(screen.getByRole("button", { name: "SAVE VEHICLE INFO" }));
    expect(handleUpdateVehicleSpecsMock).toHaveBeenCalledWith("v1", expect.any(Object));
  });
});

describe("DashboardView Garage notification banner dismissal", () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
    });
    mockVehicle = {
      id: "v1",
      name: "Daily Driver",
      make: "Toyota",
      model: "Camry",
      year: 2022,
    };
    mockAlerts = [
      {
        id: "oil",
        title: "LOW OIL HEALTH",
        description: "Engine oil health at 15% (5,000 mi interval). Schedule service soon.",
        variant: "warning",
      },
      {
        id: "tire-pressure",
        title: "LOW TIRE PRESSURE",
        description: "Below 32 PSI threshold: FL (28).",
        variant: "destructive",
      },
    ];
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "localStorage", {
      value: originalLocalStorage,
      configurable: true,
    });
  });

  it("dismisses an individual alert banner and persists across remounts", () => {
    const { unmount } = render(<DashboardView />);
    expect(screen.getByText("LOW OIL HEALTH")).toBeInTheDocument();
    expect(screen.getByText("LOW TIRE PRESSURE")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Dismiss LOW OIL HEALTH alert" }));

    expect(screen.queryByText("LOW OIL HEALTH")).not.toBeInTheDocument();
    expect(screen.getByText("LOW TIRE PRESSURE")).toBeInTheDocument();

    unmount();
    render(<DashboardView />);
    expect(screen.queryByText("LOW OIL HEALTH")).not.toBeInTheDocument();
    expect(screen.getByText("LOW TIRE PRESSURE")).toBeInTheDocument();
  });

  it("keeps alerts separate per vehicle and shows escalated alerts", () => {
    let view = render(<DashboardView />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss LOW OIL HEALTH alert" }));
    expect(screen.queryByText("LOW OIL HEALTH")).not.toBeInTheDocument();

    // Switching to another vehicle still shows its own alert
    mockVehicle = { ...mockVehicle, id: "v2", name: "Weekend Car" };
    view.unmount();
    view = render(<DashboardView />);
    expect(screen.getByText("LOW OIL HEALTH")).toBeInTheDocument();

    // Switching back to v1 keeps it dismissed until severity/title escalates
    mockVehicle = { ...mockVehicle, id: "v1", name: "Daily Driver" };
    view.unmount();
    view = render(<DashboardView />);
    expect(screen.queryByText("LOW OIL HEALTH")).not.toBeInTheDocument();

    mockAlerts = [
      {
        id: "oil",
        title: "OIL CHANGE OVERDUE",
        description: "Engine oil health at 0% (5,000 mi interval). Schedule service soon.",
        variant: "destructive",
      },
    ];
    view.unmount();
    render(<DashboardView />);
    expect(screen.getByText("OIL CHANGE OVERDUE")).toBeInTheDocument();
  });

  it("resurfaces dismissed alerts after 24 hours", () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-24T10:00:00Z"));
      let view = render(<DashboardView />);

      fireEvent.click(screen.getByRole("button", { name: "Dismiss LOW OIL HEALTH alert" }));
      expect(screen.queryByText("LOW OIL HEALTH")).not.toBeInTheDocument();

      // Still dismissed after 23 hours
      vi.advanceTimersByTime(23 * 60 * 60 * 1000);
      view.unmount();
      view = render(<DashboardView />);
      expect(screen.queryByText("LOW OIL HEALTH")).not.toBeInTheDocument();

      // Reappears after 24 hours
      vi.advanceTimersByTime(60 * 60 * 1000);
      view.unmount();
      render(<DashboardView />);
      expect(screen.getByText("LOW OIL HEALTH")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
