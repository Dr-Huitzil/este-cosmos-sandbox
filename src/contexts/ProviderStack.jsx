import { ThemeProvider } from "./ui/ThemeProvider";
import { NavigationProvider } from "./ui/NavigationProvider";
import { ModalProvider } from "./ui/ModalProvider";
import { FleetProvider } from "./FleetContext";
import { AnalyticsProvider } from "./AnalyticsContext";

export function ProviderStack({ children }) {
  return (
    <ThemeProvider>
      <NavigationProvider>
        <ModalProvider>
          <FleetProvider>
            <AnalyticsProvider>{children}</AnalyticsProvider>
          </FleetProvider>
        </ModalProvider>
      </NavigationProvider>
    </ThemeProvider>
  );
}
