import { useMutation, useQuery } from "@tanstack/react-query"
import { router, useLocalSearchParams } from "expo-router"
import { useState } from "react"
import { ActivityIndicator, ScrollView, View } from "react-native"
import { Alert } from "@/lib/alert"
import { IconButton } from "@/components/icons"
import { KeyboardAvoidingView } from "@/components/keyboard"
import { Button } from "@/components/rn/button"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/rn/text"
import { SignedIn } from "@/components/signed-in"
import { EmptyState } from "@/components/ui"
import { useApi } from "@/lib/auth"
import { success } from "@/lib/haptics"
import { PAGE, cn } from "@/lib/utils"
import { RowsSkeleton } from "@/components/skeletons"

export default function EnvRoute() {
  return (
    <SignedIn>
      <EnvScreen />
    </SignedIn>
  )
}

function EnvScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const api = useApi()
  // Secrets: dropped from memory on leaving, and never written to the disk cache.
  const env = useQuery({ queryKey: ["env", id], queryFn: () => api.getEnv(id), gcTime: 0, staleTime: Infinity })

  if (env.isLoading) return <RowsSkeleton count={4} />
  if (!env.data) return <EmptyState icon="alert-circle" title="Couldn't load variables" body={env.error?.message} />
  return <EnvForm chatId={id} initial={env.data} />
}

function EnvForm({ chatId, initial }: { chatId: string; initial: Record<string, string> }) {
  const api = useApi()
  const [rows, setRows] = useState(() => Object.entries(initial).map(([key, value], i) => ({ n: i, key, value })))
  const [next, setNext] = useState(rows.length)
  const save = useMutation({
    mutationFn: () =>
      api.setEnv(chatId, Object.fromEntries(rows.filter((r) => r.key.trim()).map((r) => [r.key.trim(), r.value]))),
    onSuccess: () => {
      success()
      router.back()
    },
    onError: (e) => Alert.alert("Couldn't save", e.message),
  })
  const edit = (n: number, patch: { key?: string; value?: string }) =>
    setRows((list) => list.map((r) => (r.n === n ? { ...r, ...patch } : r)))

  return (
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView contentContainerClassName={cn(PAGE, "gap-3 p-4")} keyboardShouldPersistTaps="handled">
        <Text className="text-sm text-muted-foreground">Variables for this chat&apos;s sandbox. Repository-wide ones are managed on desktop.</Text>
        {rows.map((r) => (
          <View key={r.n} className="flex-row items-center gap-2">
            <Input value={r.key} onChangeText={(key) => edit(r.n, { key })} placeholder="KEY" autoCapitalize="characters" autoCorrect={false} className="flex-1" />
            <Input value={r.value} onChangeText={(value) => edit(r.n, { value })} placeholder="value" secureTextEntry autoCapitalize="none" autoCorrect={false} className="flex-1" />
            <IconButton icon="trash" label="Remove" className="size-5 text-muted-foreground" onPress={() => setRows((l) => l.filter((x) => x.n !== r.n))} />
          </View>
        ))}
        <Button
          variant="outline"
          onPress={() => {
            setRows((l) => [...l, { n: next, key: "", value: "" }])
            setNext(next + 1)
          }}
        >
          <Text>Add variable</Text>
        </Button>
        <Button onPress={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <ActivityIndicator colorClassName="accent-primary-foreground" /> : <Text>Save</Text>}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}
