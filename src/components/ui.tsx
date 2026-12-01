// App building blocks on top of React Native Reusables (src/components/rn),
// styled with Uniwind classes and the web app's theme tokens (src/global.css).
// Screens use these, so they keep a small, stable API while the look comes
// from shadcn. Each takes `className`; `style` still works for one-off tweaks.

import type { ReactNode } from "react"
import type { StyleProp, TextStyle, ViewStyle } from "react-native"
import { ActivityIndicator, Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"
import { type IconName, Glyph } from "@/components/icons"
import { Badge as RnBadge } from "@/components/rn/badge"
import { Button as RnButton } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import type { RunStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

export type { IconName } from "@/components/icons"
export { Text } from "@/components/rn/text"

// --- Button -----------------------------------------------------------------

type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive"

export function Button({
  title,
  onPress,
  variant = "default",
  icon,
  loading,
  disabled,
  className,
  style,
}: {
  title: string
  onPress?: () => void
  variant?: ButtonVariant
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  className?: string
  style?: StyleProp<ViewStyle>
}) {
  const spinner = useCSSVariable(
    variant === "default" ? "--color-primary-foreground" : variant === "destructive" ? "--color-white" : "--color-foreground"
  )
  return (
    <RnButton
      variant={variant}
      size="lg"
      onPress={onPress}
      disabled={disabled || loading}
      className={className}
      style={style}
    >
      {loading ? (
        <ActivityIndicator color={typeof spinner === "string" ? spinner : undefined} />
      ) : (
        <>
          {icon ? <Glyph name={icon} className="size-4" /> : null}
          <Text>{title}</Text>
        </>
      )}
    </RnButton>
  )
}

export function IconButton({
  icon,
  onPress,
  label,
  className,
}: {
  icon: IconName
  onPress: () => void
  label: string
  className?: string
}) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label} className="active:opacity-60">
      <Glyph name={icon} className={cn("size-[22px] text-foreground", className)} />
    </Pressable>
  )
}

// --- Card / Section ----------------------------------------------------------

/** A grouped list container (iOS-settings style), using shadcn card colours. */
export function Card({ children, className, style }: { children: ReactNode; className?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View className={cn("overflow-hidden rounded-xl border border-border bg-card", className)} style={style}>
      {children}
    </View>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text className="mx-1 mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</Text>
  )
}

/** A tappable settings/list row: label on the left, value + chevron on the right. */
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
      className={cn(
        "min-h-12 flex-row items-center gap-3 px-3.5 py-2.5 active:bg-accent",
        !last && "border-b border-border"
      )}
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

// --- Badge --------------------------------------------------------------------

type BadgeVariant = "default" | "secondary" | "outline" | "destructive" | "success" | "warning"

export function Badge({ label, variant = "secondary" }: { label: string; variant?: BadgeVariant }) {
  // success/warning aren't shadcn variants; build them on the base badge.
  if (variant === "success") {
    return (
      <RnBadge variant="default" className="self-start">
        <Text>{label}</Text>
      </RnBadge>
    )
  }
  if (variant === "warning") {
    return (
      <RnBadge variant="default" className="self-start bg-warning">
        <Text className="text-black">{label}</Text>
      </RnBadge>
    )
  }
  return (
    <RnBadge variant={variant} className="self-start">
      <Text className={variant === "outline" ? "text-muted-foreground" : undefined}>{label}</Text>
    </RnBadge>
  )
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  const variants: Record<RunStatus, BadgeVariant> = {
    pending: "outline",
    running: "warning",
    completed: "success",
    error: "destructive",
  }
  const labels: Record<RunStatus, string> = {
    pending: "Queued",
    running: "Running",
    completed: "Done",
    error: "Failed",
  }
  return <Badge label={labels[status] ?? status} variant={variants[status] ?? "outline"} />
}

// --- States ---------------------------------------------------------------------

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

export function Muted({ children, className, style }: { children: ReactNode; className?: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text className={cn("text-[13px] text-muted-foreground", className)} style={style}>
      {children}
    </Text>
  )
}
