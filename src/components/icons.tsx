// App icons: Lucide (what the web app uses), rendered through RNR's <Icon>
// so they take className colours and sizes. Screens refer to icons by name;
// add a name here to use a new one. Explicit imports keep the bundle small.

import {
  Archive,
  BookOpen,
  Bug,
  ExternalLink,
  Bell,
  FileDiff,
  FileText,
  Info,
  GitBranchPlus,
  GitCommitVertical,
  GitMerge,
  CircleQuestionMark,
  Link2Off,
  ListChecks,
  Mail,
  Menu,
  Ellipsis,
  EllipsisVertical,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Plug,
  Rocket,
  Share2,
  Sparkles,
  Square,
  SquarePen,
  Trash2,
  TriangleAlert,
  Variable,
  Webhook,
  CircleX,
  ArchiveRestore,
  ArrowUp,
  Book,
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  Cpu,
  GitBranch,
  GitPullRequest,
  Inbox,
  Layers,
  Lock,
  LogIn,
  LogOut,
  type LucideIcon,
  MessageSquare,
  Monitor,
  Moon,
  Play,
  Plus,
  Repeat,
  Search,
  Server,
  Settings,
  Sun,
  Sunrise,
  User,
  WifiOff,
  X,
  Zap,
} from "lucide-react-native"
import { Pressable } from "react-native"
import { Icon } from "@/components/rn/icon"
import { cn } from "@/lib/utils"

export const ICONS = {
  "alert-circle": CircleAlert,
  archive: Archive,
  "book-open": BookOpen,
  "bug": Bug,
  "external-link": ExternalLink,
  "bell": Bell,
  "file-diff": FileDiff,
  "file-text": FileText,
  "paperclip": Paperclip,
  "git-branch-plus": GitBranchPlus,
  "git-commit": GitCommitVertical,
  "git-merge": GitMerge,
  "help": CircleQuestionMark,
  "link-off": Link2Off,
  "list-checks": ListChecks,
  "mail": Mail,
  "menu": Menu,
  "more-horizontal": Ellipsis,
  "more-vertical": EllipsisVertical,
  "pencil": Pencil,
  "pin": Pin,
  "pin-off": PinOff,
  "plug": Plug,
  "rocket": Rocket,
  "share": Share2,
  "sparkles": Sparkles,
  "square": Square,
  "square-pen": SquarePen,
  "trash": Trash2,
  "triangle-alert": TriangleAlert,
  "variable": Variable,
  "webhook": Webhook,
  "x-circle": CircleX,
  "archive-restore": ArchiveRestore,
  "arrow-up": ArrowUp,
  book: Book,
  bookmark: Bookmark,
  calendar: Calendar,
  check: Check,
  "check-circle": CircleCheck,
  "chevron-down": ChevronDown,
  "chevron-up": ChevronUp,
  "chevron-right": ChevronRight,
  clock: Clock,
  cpu: Cpu,
  "git-branch": GitBranch,
  "git-pull-request": GitPullRequest,
  inbox: Inbox,
  layers: Layers,
  lock: Lock,
  info: Info,
  "log-in": LogIn,
  "log-out": LogOut,
  "message-square": MessageSquare,
  monitor: Monitor,
  moon: Moon,
  play: Play,
  plus: Plus,
  repeat: Repeat,
  search: Search,
  server: Server,
  settings: Settings,
  sun: Sun,
  sunrise: Sunrise,
  user: User,
  "wifi-off": WifiOff,
  x: X,
  zap: Zap,
} satisfies Record<string, LucideIcon>

export type IconName = keyof typeof ICONS

/**
 * An app icon by name. Colour and size come from className
 * (`text-muted-foreground size-4`), or from `color`/`size` when a value is
 * only known at runtime (tab bar icons).
 */
export function Glyph({
  name,
  className,
  color,
  size,
}: {
  name: IconName
  className?: string
  color?: string
  size?: number
}) {
  return <Icon as={ICONS[name]} className={className} color={color} size={size} />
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
