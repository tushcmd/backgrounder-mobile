import { SafeAreaView as RNSafeAreaView } from "react-native-safe-area-context"
import { withUniwind } from "uniwind"

/**
 * Uniwind only styles React Native's own components. Third-party components
 * ignore `className` until they're wrapped, so use this instead of importing
 * SafeAreaView from react-native-safe-area-context.
 */
export const SafeAreaView = withUniwind(RNSafeAreaView)
