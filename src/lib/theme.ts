import { useColorScheme } from "react-native"

const light = {
  bg: "#ffffff",
  surface: "#f4f4f5",
  border: "#e4e4e7",
  text: "#18181b",
  muted: "#71717a",
  accent: "#2563eb",
  accentText: "#ffffff",
  userBubble: "#2563eb",
  userText: "#ffffff",
  danger: "#dc2626",
  success: "#16a34a",
  code: "#f4f4f5",
}

const dark: typeof light = {
  bg: "#09090b",
  surface: "#18181b",
  border: "#27272a",
  text: "#fafafa",
  muted: "#a1a1aa",
  accent: "#3b82f6",
  accentText: "#ffffff",
  userBubble: "#1d4ed8",
  userText: "#ffffff",
  danger: "#f87171",
  success: "#4ade80",
  code: "#18181b",
}

export type Theme = typeof light

export function useTheme(): Theme {
  return useColorScheme() === "dark" ? dark : light
}
