
export type ThemeMode = "light" | "dark";

export interface ThemeColors {
  background: string;
  backgroundSecondary: string;
  surface: string;
  surfaceElevated: string;

  primary: string;
  primaryDark: string;
  blue: string;
  pink: string;
  orange: string;

  green: string;
  red: string;

  text: string;
  textSecondary: string;
  textMuted: string;

  border: string;
  white: string;

  incomeBackground: string;
  expenseBackground: string;
  projectBackground: string;
  approvalBackground: string;
}

export const THEMES: Record<ThemeMode, ThemeColors> = {
  light: {
    background: "#F4F6FC",
    backgroundSecondary: "#FFFFFF",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",

    primary: "#8065F5",
    primaryDark: "#46358F",
    blue: "#4D91F5",
    pink: "#D96CC2",
    orange: "#F4A45F",

    green: "#26B98A",
    red: "#EF6478",

    text: "#24213B",
    textSecondary: "#77748B",
    textMuted: "#A4A1B4",

    border: "#E8E8F1",
    white: "#FFFFFF",

    incomeBackground: "#E2F7F0",
    expenseBackground: "#FFF0E3",
    projectBackground: "#E6F0FF",
    approvalBackground: "#F8E8F6",
  },

  dark: {
    background: "#090D1B",
    backgroundSecondary: "#101629",
    surface: "#151B2D",
    surfaceElevated: "#1C2540",

    primary: "#9B82FF",
    primaryDark: "#6049C3",
    blue: "#579EFF",
    pink: "#E276D0",
    orange: "#FFAD70",

    green: "#38D6A0",
    red: "#FF7185",

    text: "#F5F5FF",
    textSecondary: "#A2A8BC",
    textMuted: "#747D96",

    border: "#293149",
    white: "#FFFFFF",

    incomeBackground: "#123B36",
    expenseBackground: "#493020",
    projectBackground: "#1D3457",
    approvalBackground: "#462744",
  },
};

export const COLORS = THEMES.light;

export const GRADIENTS = {
  primary: ["#8065F5", "#4D91F5"],
  balance: ["#6049C3", "#46358F", "#352B70"],
  darkBalance: ["#35266F", "#211B4D", "#171638"],
};
