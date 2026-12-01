// Small shadcn-style building blocks, using the web app's tokens (theme.ts).
// Variant names follow shadcn's Button/Badge so screens read like the web code.
// Icons are Feather (lucide, which the web uses, is a fork of Feather), from
// @expo/vector-icons, so no extra native module or rebuild is needed.

import type { ComponentProps, ReactNode } from "react"
import type { StyleProp, TextStyle, ViewStyle } from "react-native"
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native"
import { Feather } from "@expo/vector-icons"
import { radius, useTheme } from "@/lib/theme"
import type { RunStatus } from "@/lib/types"

export type IconName = ComponentProps<typeof Feather>["name"]

// --- Button -----------------------------------------------------------------

type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive"

export function Button({
  title,
  onPress,
  variant = "default",
  icon,
  loading,
  disabled,
  style,
}: {
  title: string
  onPress?: () => void
  variant?: ButtonVariant
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const t = useTheme()
  const colors: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    default: { bg: t.primary, fg: t.primaryForeground },
    secondary: { bg: t.secondary, fg: t.secondaryForeground },
    outline: { bg: "transparent", fg: t.foreground, border: t.border },
    ghost: { bg: "transparent", fg: t.foreground },
    destructive: { bg: t.destructive, fg: t.destructiveForeground },
  }
  const c = colors[variant]
  const inactive = disabled || loading
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: c.bg,
          borderColor: c.border ?? "transparent",
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon ? <Feather name={icon} size={16} color={c.fg} /> : null}
          <Text style={[styles.buttonText, { color: c.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  )
}

export function IconButton({
  icon,
  onPress,
  label,
  color,
}: {
  icon: IconName
  onPress: () => void
  label: string
  color?: string
}) {
  const t = useTheme()
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityLabel={label} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <Feather name={icon} size={22} color={color ?? t.foreground} />
    </Pressable>
  )
}

// --- Card / Section ----------------------------------------------------------

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme()
  return <View style={[styles.card, { backgroundColor: t.card, borderColor: t.border }, style]}>{children}</View>
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const t = useTheme()
  return <Text style={[styles.sectionTitle, { color: t.mutedForeground }]}>{children}</Text>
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
  const t = useTheme()
  const color = destructive ? t.destructive : t.foreground
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.row,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border },
        { backgroundColor: pressed ? t.accent : "transparent" },
      ]}
    >
      {icon ? <Feather name={icon} size={18} color={destructive ? t.destructive : t.mutedForeground} /> : null}
      <Text style={[styles.rowLabel, { color }]}>{label}</Text>
      {value ? (
        <Text numberOfLines={1} style={[styles.rowValue, { color: t.mutedForeground }]}>
          {value}
        </Text>
      ) : null}
      {onPress && !destructive ? <Feather name="chevron-right" size={18} color={t.mutedForeground} /> : null}
    </Pressable>
  )
}

// --- Badge --------------------------------------------------------------------

type BadgeVariant = "default" | "secondary" | "outline" | "destructive" | "success" | "warning"

export function Badge({ label, variant = "secondary" }: { label: string; variant?: BadgeVariant }) {
  const t = useTheme()
  const map: Record<BadgeVariant, { bg: string; fg: string; border?: string }> = {
    default: { bg: t.primary, fg: t.primaryForeground },
    secondary: { bg: t.secondary, fg: t.secondaryForeground },
    outline: { bg: "transparent", fg: t.mutedForeground, border: t.border },
    destructive: { bg: t.destructive, fg: t.destructiveForeground },
    success: { bg: t.primary, fg: t.primaryForeground },
    warning: { bg: t.warning, fg: "#111" },
  }
  const c = map[variant]
  return (
    <View style={[styles.badge, { backgroundColor: c.bg, borderColor: c.border ?? "transparent" }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{label}</Text>
    </View>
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
  return <View style={styles.centered}>{children ?? <ActivityIndicator />}</View>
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
  const t = useTheme()
  return (
    <View style={styles.empty}>
      {icon ? <Feather name={icon} size={32} color={t.mutedForeground} /> : null}
      <Text style={[styles.emptyTitle, { color: t.foreground }]}>{title}</Text>
      {body ? <Text style={[styles.emptyBody, { color: t.mutedForeground }]}>{body}</Text> : null}
      {action}
    </View>
  )
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const t = useTheme()
  return <Text style={[{ color: t.mutedForeground, fontSize: 13 }, style]}>{children}</Text>
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  buttonText: { fontSize: 15, fontWeight: "600" },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: "hidden" },
  sectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 24,
    marginBottom: 8,
    marginHorizontal: 4,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10 },
  rowLabel: { fontSize: 15 },
  rowValue: { flex: 1, textAlign: "right", fontSize: 15 },
  badge: { borderRadius: radius.full, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2, alignSelf: "flex-start" },
  badgeText: { fontSize: 11, fontWeight: "700" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  empty: { alignItems: "center", gap: 8, paddingTop: 64, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: "600", textAlign: "center" },
  emptyBody: { fontSize: 14, textAlign: "center", lineHeight: 20 },
})
