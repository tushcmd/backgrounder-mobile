import { KeyboardAvoidingView as KCKeyboardAvoidingView } from "react-native-keyboard-controller"
import { withUniwind } from "uniwind"

// react-native-keyboard-controller's view is a third-party component, so Uniwind
// ignores `className` on it unless it is wrapped (without this `flex-1` is lost
// and the composer never moves above the keyboard).
export const KeyboardAvoidingView = withUniwind(KCKeyboardAvoidingView)
