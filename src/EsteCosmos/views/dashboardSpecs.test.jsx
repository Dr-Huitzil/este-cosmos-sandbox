import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { DashboardView } from "./dashboardView";
import { VehicleSpecsModal } from "@/EsteCosmos/modals/vehicleSpecsModal";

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
      alerts: [],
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
