import { useState, useMemo } from "react";
import { NavigationContext } from "./contexts";

export function NavigationProvider({ children }) {
  const [currentView, setCurrentView] = useState("dashboard");
  const [activeTab, setActiveTab] = useState("fuel");

  const value = useMemo(
    () => ({ currentView, setCurrentView, activeTab, setActiveTab }),
    [currentView, activeTab],
  );

  return <NavigationContext value={value}>{children}</NavigationContext>;
}
