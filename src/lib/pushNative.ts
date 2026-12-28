// Connects the pure push logic in push.ts to the real native modules.

import Constants from "expo-constants"
import * as Device from "expo-device"
import * as Notifications from "expo-notifications"
import { AndroidImportance } from "expo-notifications"
import { Platform } from "react-native"
import { getActiveChat } from "./activeChat"
import type { ApiClient } from "./api"
import { deleteItem, getItem, setItem } from "./storage"
import { shouldShowBanner, type NotificationsAdapter, type PushApi, type PushDeps, type PushPermission, type TokenStore } from "./push"

const TOKEN_KEY = "push-token"
const CHANNEL_ID = "default"

/** Push needs a native build on a phone; web and Expo Go builds without the module skip it. */
export const pushSupported = Platform.OS === "android" || Platform.OS === "ios"

export const tokenStore: TokenStore = {
  get: () => getItem(TOKEN_KEY),
  set: (t) => setItem(TOKEN_KEY, t),
  clear: () => deleteItem(TOKEN_KEY),
}

export function pushApi(api: ApiClient): PushApi {
  return { register: (t) => api.registerPushToken(t), unregister: (t) => api.unregisterPushToken(t) }
}

function toPermission(p: Notifications.NotificationPermissionsStatus): PushPermission {
  const state = p.granted ? "granted" : p.status === Notifications.PermissionStatus.DENIED ? "denied" : "undetermined"
  return { state, canAskAgain: p.canAskAgain }
}

export const notificationsAdapter: NotificationsAdapter = {
  isPhysicalDevice: () => Device.isDevice,
  async getPermission() {
    return toPermission(await Notifications.getPermissionsAsync())
  },
  async requestPermission() {
    return toPermission(await Notifications.requestPermissionsAsync())
  },
  async ensureChannel() {
    if (Platform.OS !== "android") return
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Agent updates",
      importance: AndroidImportance.HIGH,
    })
  },
  async getPushToken() {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId
    if (!projectId) throw new Error("Missing the EAS projectId")
    return (await Notifications.getExpoPushTokenAsync({ projectId })).data
  },
}

export function pushDeps(api: ApiClient): PushDeps {
  return { api: pushApi(api), store: tokenStore, notifications: notificationsAdapter }
}

/** Show a banner in the foreground, except for the chat that is already open. */
export function installForegroundHandler() {
  if (!pushSupported) return
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => ({
      shouldShowBanner: shouldShowBanner(notification.request.content.data, getActiveChat()),
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
}
