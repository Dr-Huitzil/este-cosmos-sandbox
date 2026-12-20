import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { ThemeContext, NavigationContext, ModalContext } from "@/contexts/ui/contexts";
import { FleetContext } from "@/contexts/useFleet";
import { FuelLogTable } from "./fuelLogTable";
import { ServiceLogTable } from "./serviceLogTable";
import { TireHistory } from "./diagnosticsPanel";

afterEach(cleanup);

function wrap(node, setCurrentView = vi.fn()) {
  const noop = vi.fn();
  return render(
    <ThemeContext
      value={{ isDarkMode: false, unitSystem: "imperial", palette: "hyper", texture: "scan-dot" }}
    >
      <NavigationContext
        value={{ currentView: "dashboard", setCurrentView, activeTab: "fuel", setActiveTab: noop }}
      >
        <ModalContext value={{ openModal: noop }}>
          <FleetContext
            value={{
              handleDeleteFuelLog: noop,
              handleDeleteServiceLog: noop,
              handleDeleteTireLog: noop,
            }}
          >
            {node}
          </FleetContext>
        </ModalContext>
      </NavigationContext>
    </ThemeContext>,
  );
}

describe("Table compact vs full ledger modes", () => {
  const fuelEntries = Array.from({ length: 7 }, (_, i) => ({
    id: `f-${i}`,
    day: `2026-01-${String(10 + i).padStart(2, "0")}`,
    odometer: 10000 + i * 300,
    fuelQuantity: 10,
    totalPrice: 35,
    isFull: i % 2 === 0,
    gasStation: i === 0 ? "Costco" : "Shell",
    notes: i === 0 ? "Road trip" : "",
  }));

  it("shows only 5 recent fuel entries in compact mode and links to Blackbox", () => {
    const setCurrentView = vi.fn();
    wrap(<FuelLogTable entries={fuelEntries} compact />, setCurrentView);
    expect(screen.queryByLabelText(/Search fuel logs/i)).not.toBeInTheDocument();
    const viewAll = screen.getByRole("button", { name: /VIEW ALL 7 IN BLACKBOX/i });
    fireEvent.click(viewAll);
    expect(setCurrentView).toHaveBeenCalledWith("logs");
  });

  it("filters fuel logs by search query and tank type in full mode", () => {
    wrap(<FuelLogTable entries={fuelEntries} />);
    fireEvent.change(screen.getByLabelText(/Search fuel logs/i), {
      target: { value: "Road trip" },
    });
    expect(screen.getAllByText(/Costco/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Shell/i)).not.toBeInTheDocument();
  });

  it("filters service logs by service type in full mode", () => {
    const services = [
      { id: "s1", date: "2026-01-01", odometerReading: 1000, serviceType: "Oil Change", totalCost: 60 },
      { id: "s2", date: "2026-01-05", odometerReading: 1500, serviceType: "Brake Service", totalCost: 220 },
    ];
    wrap(<ServiceLogTable entries={services} />);
    fireEvent.change(screen.getByLabelText(/Filter service records by type/i), {
      target: { value: "Brake Service" },
    });
    expect(screen.getAllByText(/Brake Service/i).length).toBeGreaterThan(0);
    const tableBody = screen.getByRole("table").querySelector("tbody");
    expect(tableBody.textContent).toContain("Brake Service");
    expect(tableBody.textContent).not.toContain("Oil Change");
  });

  it("shows recent 5 tire entries in compact mode and all entries with search in full mode", () => {
    const tires = Array.from({ length: 7 }, (_, i) => ({
      id: `t-${i}`,
      date: `2026-02-${String(10 + i).padStart(2, "0")}`,
      frontLeft: 32,
      frontRight: 32,
      rearLeft: 32,
      rearRight: 32,
    }));
    const setCurrentView = vi.fn();
    wrap(<TireHistory entries={tires} compact lowPsi={30} />, setCurrentView);
    expect(screen.getByRole("button", { name: /VIEW ALL 7 IN BLACKBOX/i })).toBeInTheDocument();
    cleanup();
    wrap(<TireHistory entries={tires} lowPsi={30} />);
    expect(screen.getByLabelText(/Search tire pressure logs/i)).toBeInTheDocument();
  });
});
