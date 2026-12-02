import { useEffect, useState } from "react"
import { Uniwind } from "uniwind"
import { getItem, setItem } from "@/lib/storage"

export type ThemePref = "system" | "light" | "dark"
const KEY = "theme-pref"

export const THEME_LABELS: Record<ThemePref, string> = { system: "System", light: "Light", dark: "Dark" }

function isPref(v: unknown): v is ThemePref {
  return v === "system" || v === "light" || v === "dark"
}

/** Apply the saved choice at startup. */
export async function restoreThemePref(): Promise<void> {
  const saved = await getItem(KEY)
  if (isPref(saved)) Uniwind.setTheme(saved)
}

export function useThemePref(): [ThemePref, (p: ThemePref) => void] {
  const [pref, setPref] = useState<ThemePref>("system")
  useEffect(() => {
    void getItem(KEY).then((v) => {
      if (isPref(v)) setPref(v)
    })
  }, [])
  return [
    pref,
    (p) => {
      setPref(p)
      Uniwind.setTheme(p)
      void setItem(KEY, p)
    },
  ]
}
