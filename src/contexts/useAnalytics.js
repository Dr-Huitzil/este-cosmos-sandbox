import { createContext, useContext } from "react";

export const AnalyticsContext = createContext(null);
export const useAnalytics = () => useContext(AnalyticsContext);
