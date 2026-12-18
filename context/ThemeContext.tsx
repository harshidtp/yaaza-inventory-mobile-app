import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { THEMES, type ThemeMode } from "@/constants/theme";

type ThemeContextType = {
  mode: ThemeMode;
  colors: (typeof THEMES)["light"];
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
};

const STORAGE_KEY = "yaaza-theme-mode";

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("light");

  useEffect(() => {
    let mounted = true;

    async function loadTheme() {
      try {
        const savedTheme = await AsyncStorage.getItem(STORAGE_KEY);

        if (mounted && (savedTheme === "light" || savedTheme === "dark")) {
          setMode(savedTheme);
        }
      } catch (error) {
        console.warn("Could not load saved theme:", error);
      }
    }

    loadTheme();

    return () => {
      mounted = false;
    };
  }, []);

  const setTheme = (nextMode: ThemeMode) => {
    setMode(nextMode);

    AsyncStorage.setItem(STORAGE_KEY, nextMode).catch((error) => {
      console.warn("Could not save theme:", error);
    });
  };

  const toggleTheme = () => {
    setTheme(mode === "light" ? "dark" : "light");
  };

  const value: ThemeContextType = {
    mode,
    colors: THEMES[mode],
    isDark: mode === "dark",
    toggleTheme,
    setTheme,
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useAppTheme must be used inside ThemeProvider");
  }

  return context;
}
