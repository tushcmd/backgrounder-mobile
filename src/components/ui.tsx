// Small app-specific building blocks shared by several screens. Everything is
// styled with Uniwind classes; the generic controls (Button, Badge, Text, Input,
// Switch) come straight from React Native Reusables in ./rn and are re-exported
// here so screens have one import.

import type { ReactNode } from "react"
import { ActivityIndicator, Pressable, RefreshControl, View } from "react-native"
import { Glyph, type IconName } from "@/components/icons"
import { Badge } from "@/components/rn/badge"
import { Text } from "@/components/rn/text"
import type { RunStatus } from "@/lib/types"
import { useNow } from "@/hooks/useNow"
import { timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"

export { Badge } from "@/components/rn/badge"
export { Button } from "@/components/rn/button"
export { Text } from "@/components/rn/text"
export { IconButton } from "@/components/icons"

/** A rounded, bordered container for a group of rows (shadcn card colours). */
export function Group({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn("overflow-hidden rounded-xl border border-border bg-card", className)}>{children}</View>
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text className="mx-1 mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</Text>
  )
}

/** A list row: label on the left, value and chevron on the right. Tappable when `onPress` is set. */
export function Row({
  label,
  value,
  onPress,
  icon,
  destructive,
  last,
}: {
  label: string
  value?: string
  onPress?: () => void
  icon?: IconName
  destructive?: boolean
  last?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      className={cn("min-h-12 flex-row items-center gap-3 px-3.5 py-2.5 active:bg-accent", !last && "border-b border-border")}
    >
      {icon ? (
        <Glyph name={icon} className={cn("size-[18px]", destructive ? "text-destructive" : "text-muted-foreground")} />
      ) : null}
      <Text className={cn("text-[15px]", destructive ? "text-destructive" : "text-foreground")}>{label}</Text>
      {value ? (
        <Text numberOfLines={1} className="flex-1 text-right text-[15px] text-muted-foreground">
          {value}
        </Text>
      ) : (
        <View className="flex-1" />
      )}
      {onPress && !destructive ? <Glyph name="chevron-right" className="size-[18px] text-muted-foreground" /> : null}
    </Pressable>
  )
}

export function Centered({ children }: { children?: ReactNode }) {
  return <View className="flex-1 items-center justify-center p-6">{children ?? <ActivityIndicator />}</View>
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: IconName
  title: string
  body?: string
  action?: ReactNode
}) {
  return (
    <View className="items-center gap-2 px-8 pt-16">
      {icon ? <Glyph name={icon} className="size-8 text-muted-foreground" /> : null}
      <Text className="text-center font-semibold">{title}</Text>
      {body ? <Text className="text-center text-sm leading-5 text-muted-foreground">{body}</Text> : null}
      {action}
    </View>
  )
}

const LABELS: Record<RunStatus, string> = { pending: "Queued", running: "Running", completed: "Done", error: "Failed" }

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const variant = status === "error" ? "destructive" : status === "pending" ? "outline" : "default"
  return (
    <Badge variant={variant} className={cn("self-start", status === "running" && "bg-warning")}>
      <Text className={cn(status === "pending" && "text-muted-foreground", status === "running" && "text-black")}>
        {LABELS[status] ?? status}
      </Text>
    </Badge>
  )
}

/** Pull-to-refresh control with the app colours (spinner and Android circle). */
// A plain function, not a component: react-native-web clones the `refreshControl`
// element and hands it the list as children, so it must be a real RefreshControl.
export function refreshControl({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  return (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColorClassName="accent-muted-foreground"
      colorsClassName="accent-foreground"
      progressBackgroundColorClassName="accent-card"
    />
  )
}

/** Shown when a refresh failed but older data is still on screen. */
export function StaleBanner({ updatedAt, onRetry }: { updatedAt: number; onRetry: () => void }) {
  const now = useNow()
  return (
    <Pressable onPress={onRetry} className="flex-row items-center gap-2 bg-muted px-4 py-2 active:opacity-70">
      <Glyph name="wifi-off" className="size-4 text-muted-foreground" />
      <Text className="flex-1 text-[13px] text-muted-foreground">No connection. Showing data from {timeAgo(updatedAt, now)}.</Text>
      <Text className="text-[13px] font-semibold">Retry</Text>
    </Pressable>
  )
}
