import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocalSearchParams } from "expo-router"
import { useEffect, useState } from "react"
import { FlatList, View } from "react-native"
import { Alert } from "@/lib/alert"
import { IconButton } from "@/components/icons"
import { Button } from "@/components/rn/button"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/rn/text"
import { SignedIn } from "@/components/signed-in"
import { RowsSkeleton } from "@/components/skeletons"
import { EmptyState } from "@/components/ui"
import { useChat } from "@/hooks/queries"
import { describeError } from "@/lib/api"
import { useApi } from "@/lib/auth"
import type { SkillResult } from "@/lib/types"
import { PAGE } from "@/lib/utils"

export default function SkillsRoute() {
  return (
    <SignedIn>
      <SkillsScreen />
    </SignedIn>
  )
}

type Row = { kind: "header"; title: string } | { kind: "installed"; id: string; name: string; publisher: string; handle: string } | { kind: "result"; skill: SkillResult }

function SkillsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const api = useApi()
  const queryClient = useQueryClient()
  const chat = useChat(id)
  const repo = chat.data?.repo
  const [text, setText] = useState("")
  const [query, setQuery] = useState("")
  const [installing, setInstalling] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])

  const key = ["skills", repo]
  const installed = useQuery({ queryKey: key, queryFn: () => api.listSkills(repo!), enabled: !!repo })
  const predefined = useQuery({ queryKey: ["skills-predefined"], queryFn: () => api.predefinedSkills(), staleTime: 10 * 60_000 })
  const search = useQuery({
    queryKey: ["skills-search", query],
    queryFn: () => api.searchSkills(query),
    enabled: query.length >= 2,
    retry: false,
  })

  const remove = useMutation({
    mutationFn: (skillId: string) => api.removeSkill(skillId, id),
    onError: (e) => Alert.alert("Couldn't remove", describeError(e)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  })
  const install = useMutation({
    mutationFn: (skill: SkillResult) => api.installSkill(repo!, id, skill, !!chat.data?.sandboxId),
    onMutate: (skill) => setInstalling(skill.fullHandle),
    onError: (e) => Alert.alert("Couldn't install", describeError(e)),
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: key })
      setInstalling(null)
    },
  })

  const have = new Set((installed.data ?? []).map((s) => s.fullHandle))
  const searching = query.length >= 2
  const source = searching ? search : predefined

  const rows: Row[] = []
  if (!searching && installed.data?.length) {
    rows.push({ kind: "header", title: "Installed" })
    for (const s of installed.data) rows.push({ kind: "installed", id: s.id, name: s.name, publisher: s.publisher, handle: s.fullHandle })
  }
  if (source.data?.length) {
    rows.push({ kind: "header", title: searching ? "Results" : "Suggested" })
    for (const skill of source.data) rows.push({ kind: "result", skill })
  }

  if (chat.isLoading || installed.isLoading) return <RowsSkeleton />

  return (
    <FlatList
      data={rows}
      keyExtractor={(r, i) => (r.kind === "header" ? `h-${r.title}` : r.kind === "installed" ? `i-${r.id}` : `r-${r.skill.fullHandle}-${i}`)}
      contentContainerClassName={PAGE}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View className="p-4 pb-2">
          <Input value={text} onChangeText={setText} placeholder="Search skills" autoCapitalize="none" autoCorrect={false} />
        </View>
      }
      renderItem={({ item }) => {
        if (item.kind === "header") {
          return <Text className="px-4 pb-1 pt-4 text-xs font-medium uppercase text-muted-foreground">{item.title}</Text>
        }
        if (item.kind === "installed") {
          return (
            <View className="flex-row items-center gap-3 border-b border-border px-4 py-3">
              <View className="flex-1">
                <Text className="text-base">{item.name}</Text>
                <Text className="text-sm text-muted-foreground">{item.publisher}</Text>
              </View>
              <IconButton icon="trash" label="Remove skill" className="size-5 text-destructive" onPress={() => remove.mutate(item.id)} />
            </View>
          )
        }
        const { skill } = item
        const done = have.has(skill.fullHandle)
        return (
          <View className="flex-row items-center gap-3 border-b border-border px-4 py-3">
            <View className="flex-1">
              <Text numberOfLines={1} className="text-base">
                {skill.name}
              </Text>
              <Text numberOfLines={2} className="text-sm text-muted-foreground">
                {skill.description || skill.publisher}
              </Text>
            </View>
            <Button
              size="sm"
              variant="outline"
              disabled={done || install.isPending || !repo}
              onPress={() => install.mutate(skill)}
            >
              <Text>{done ? "Installed" : installing === skill.fullHandle ? "…" : "Install"}</Text>
            </Button>
          </View>
        )
      }}
      ListEmptyComponent={
        source.isLoading ? (
          <RowsSkeleton count={4} />
        ) : (
          <EmptyState
            icon={source.error || installed.error ? "alert-circle" : "zap"}
            title={source.error || installed.error ? "Couldn't load skills" : searching ? "No skills found" : "No skills installed"}
            body={(source.error ?? installed.error)?.message}
          />
        )
      }
    />
  )
}
