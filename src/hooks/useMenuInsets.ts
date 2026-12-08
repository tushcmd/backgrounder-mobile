import { useSafeAreaInsets } from "react-native-safe-area-context"

/** Keeps RNR dropdown menus clear of the status and navigation bars. */
export function useMenuInsets() {
  const insets = useSafeAreaInsets()
  return { top: insets.top, bottom: insets.bottom, left: 12, right: 12 }
}
