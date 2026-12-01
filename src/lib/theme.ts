import { useColorScheme } from "react-native"

// Colour tokens converted from the web app's shadcn variables
// (packages/web/app/globals.css, oklch → sRGB hex). Same names, camelCased,
// so a web class like `bg-muted text-muted-foreground` maps to
// theme.muted / theme.mutedForeground.

const light = {
  background: "#fcfcfc",
  foreground: "#0b0b0d",
  card: "#ffffff",
  cardForeground: "#0b0b0d",
  popover: "#ffffff",
  primary: "#278733",
  primaryForeground: "#ffffff",
  secondary: "#eeeef2",
  secondaryForeground: "#222222",
  muted: "#eeeef2",
  mutedForeground: "#636363",
  accent: "#f1f1f5",
  accentForeground: "#0b0b0d",
  destructive: "#cc272e",
  destructiveForeground: "#ffffff",
  border: "#d7d7db",
  input: "#d7d7db",
  ring: "#278733",
  success: "#16a34a",
  warning: "#d97706",
  diffAdd: "#dcfce7",
  diffRemove: "#fee2e2",
}

const dark: typeof light = {
  background: "#070709",
  foreground: "#eeeeee",
  card: "#0d0d0f",
  cardForeground: "#eeeeee",
  popover: "#111114",
  primary: "#4aa651",
  primaryForeground: "#070709",
  secondary: "#1a1a1d",
  secondaryForeground: "#d7d7d7",
  muted: "#161618",
  mutedForeground: "#898989",
  accent: "#1a1a1e",
  accentForeground: "#eeeeee",
  destructive: "#cc272e",
  destructiveForeground: "#eeeeee",
  border: "#2d2d30",
  input: "#1a1a1d",
  ring: "#4aa651",
  success: "#4ade80",
  warning: "#fbbf24",
  diffAdd: "#12261a",
  diffRemove: "#2c1416",
}

export type Theme = typeof light

/** The web's --radius is 0.5rem. */
export const radius = { sm: 6, md: 8, lg: 10, full: 999 }

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light
}
