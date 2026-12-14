// Skeleton placeholders used in place of spinners while lists load.

import { View } from "react-native"
import { Skeleton } from "@/components/rn/skeleton"
import { cn } from "@/lib/utils"

function Rows({ count, children }: { count: number; children: (i: number) => React.ReactNode }) {
  return <>{Array.from({ length: count }, (_, i) => <View key={i}>{children(i)}</View>)}</>
}

/** Sidebar chat rows. */
export function ChatListSkeleton() {
  return (
    <View className="gap-1 px-1 py-2">
      <Rows count={7}>{(i) => <Skeleton className={cn("h-9 rounded-lg", i % 3 === 1 ? "w-4/5" : "w-full")} />}</Rows>
    </View>
  )
}

/** Generic two-line list rows (jobs, skills, servers, files). */
export function RowsSkeleton({ count = 6 }: { count?: number }) {
  return (
    <View className="gap-4 p-4">
      <Rows count={count}>
        {() => (
          <View className="flex-row items-center gap-3">
            <Skeleton className="size-9 rounded-lg" />
            <View className="flex-1 gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </View>
          </View>
        )}
      </Rows>
    </View>
  )
}

/** Conversation while the first page of a chat loads. */
export function MessagesSkeleton() {
  return (
    <View className="flex-1 gap-5 p-4">
      <Skeleton className="h-12 w-3/4 self-end rounded-2xl" />
      <View className="gap-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-2/3" />
      </View>
      <Skeleton className="h-10 w-1/2 self-end rounded-2xl" />
      <View className="gap-2">
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-3/4" />
      </View>
    </View>
  )
}

/** Short option rows inside pickers. */
export function PickerSkeleton() {
  return (
    <View className="gap-3 px-4 py-3">
      <Rows count={5}>{() => <Skeleton className="h-10 w-full rounded-lg" />}</Rows>
    </View>
  )
}
