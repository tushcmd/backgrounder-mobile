import * as SecureStore from "expo-secure-store"
import { Platform } from "react-native"

// The session token goes in the iOS Keychain / Android Keystore. SecureStore
// has no web implementation, so web (dev only) falls back to localStorage.

export async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return globalThis.localStorage?.getItem(key) ?? null
    } catch {
      return null
    }
  }
  return SecureStore.getItemAsync(key)
}

export async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.setItem(key, value)
    } catch {}
    return
  }
  await SecureStore.setItemAsync(key, value)
}

export async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.removeItem(key)
    } catch {}
    return
  }
  await SecureStore.deleteItemAsync(key)
}
