import { createContext, useContext } from "react";

export const ThemeContext = createContext(null);
export const NavigationContext = createContext(null);
export const ModalContext = createContext(null);

export const useTheme = () => useContext(ThemeContext);
export const useNavigation = () => useContext(NavigationContext);
export const useModal = () => useContext(ModalContext);
