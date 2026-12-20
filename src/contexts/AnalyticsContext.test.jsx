import { render, screen, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { AnalyticsProvider } from "./AnalyticsContext";
import { useAnalytics } from "./useAnalytics";
import { FleetContext } from "./useFleet";
import { getLocalDateString } from "@/util/fuel-utils";

afterEach(cleanup);

function Consumer() {
  const a = useAnalytics();
  return (
    <div>
      <span data-testid="oil-health">{a.oilHealth}</span>
      <span data-testid="oil-remaining">{String(a.oilRemainingMiles)}</span>
      <span data-testid="tire-health">{a.tireHealth}</span>
      <span data-testid="low-psi">{a.lowTirePsi}</span>
      <span data-testid="alerts">{a.alerts.map((x) => `${x.id}:${x.title}`).join("|")}</span>
      <span data-testid="eff-points">{a.fuelEfficiencyData.map((d) => d.mpg).join(",")}</span>
      <span data-testid="net">{a.reimbursementStats.net}</span>
      <span data-testid="reimbursed">{a.reimbursementStats.reimbursed}</span>
      <span data-testid="cpm">{a.reimbursementStats.costPerMile.toFixed(2)}</span>
    </div>
  );
}

describe("AnalyticsProvider", () => {
  it("computes dynamic MPG even when stored mileage is stale, uses per-vehicle thresholds, and unifies Berry Reclaim", () => {
    const today = getLocalDateString();
    const vehicle = {
      id: "v1",
      name: "Test Car",
      oilIntervalMiles: 3000,
      tireRotationIntervalMiles: 6000,
      targetPsi: 35,
    };
    const fuel = [
      { id: "f1", day: today, odometer: 10000, fuelQuantity: 10, totalPrice: 40, isFull: true, mileage: 99 },
      { id: "f2", day: today, odometer: 10300, fuelQuantity: 10, totalPrice: 40, isFull: true, mileage: 12 },
    ];
    const services = [
      {
        id: "s1",
        date: today,
        odometerReading: 7600,
        serviceType: "Oil Change",
        totalCost: 100,
        reimbursable: true,
        reimbursementAmount: 30,
      },
    ];
    const tires = [
      { id: "t1", date: today, frontLeft: 33, frontRight: 35, rearLeft: 35, rearRight: 35 },
    ];
    const reclaim = [{ id: "r1", day: today, amount: 25, description: "Gas card" }];

    render(
      <FleetContext
        value={{
          selectedVehicle: vehicle,
          fuelEntries: fuel,
          serviceEntries: services,
          reclaimEntries: reclaim,
          sortedFuelEntries: [...fuel].reverse(),
          sortedServiceEntries: services,
          sortedTireEntries: tires,
        }}
      >
        <AnalyticsProvider>
          <Consumer />
        </AnalyticsProvider>
      </FleetContext>,
    );

    // Dynamic MPG ignores stale stored mileage=12 and computes (10300-10000)/10 = 30
    expect(screen.getByTestId("eff-points").textContent).toBe("30");
    // Oil: 2700 driven / 3000 interval => 10% left, 300 mi remaining
    expect(screen.getByTestId("oil-health").textContent).toBe("10");
    expect(screen.getByTestId("oil-remaining").textContent).toBe("300");
    // Tire alert triggers at per-vehicle threshold 35 (FL=33)
    expect(screen.getByTestId("low-psi").textContent).toBe("35");
    expect(screen.getByTestId("alerts").textContent).toContain("oil:LOW OIL HEALTH");
    expect(screen.getByTestId("alerts").textContent).toContain("tire-pressure:LOW TIRE PRESSURE");
    // Unified Berry Reclaim: fuel(80) + service(100) - (berry(25) + svcReimb(30)) = 125
    expect(screen.getByTestId("reimbursed").textContent).toBe("55");
    expect(screen.getByTestId("net").textContent).toBe("125");
    // Distance span: 10300 - 7600 = 2700 mi => 125/2700 ≈ 0.05
    expect(screen.getByTestId("cpm").textContent).toBe("0.05");
  });
});
