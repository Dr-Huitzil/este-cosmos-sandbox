import { createContext, useContext } from "react";

export const ToastActionsContext = createContext(null);
export const ToastStateContext = createContext([]);

export const useToast = () => useContext(ToastActionsContext);
export const useToastState = () => useContext(ToastStateContext);
