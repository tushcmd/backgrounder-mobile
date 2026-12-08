import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useLocalSearchParams } from "expo-router"
import { Alert, FlatList, Linking, View } from "react-native"
import { IconButton } from "@/components/icons"
import { Button } from "@/components/rn/button"
import { Text } from "@/components/rn/text"
import { SignedIn } from "@/components/signed-in"
import { Centered, EmptyState } from "@/components/ui"
import { useChat } from "@/hooks/queries"
import { useApi } from "@/lib/auth"
import { PAGE } from "@/lib/utils"

export default function SkillsRoute() {
  return (
    <SignedIn>
      <SkillsScreen />
    </SignedIn>
  )
}

function SkillsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const api = useApi()
  const queryClient = useQueryClient()
  const chat = useChat(id)
  const repo = chat.data?.repo
  const key = ["skills", repo]
  const skills = useQuery({ queryKey: key, queryFn: () => api.listSkills(repo!), enabled: !!repo })
  const remove = useMutation({
    mutationFn: (skillId: string) => api.removeSkill(skillId, id),
    onError: (e) => Alert.alert("Couldn't remove", e.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: key }),
  })

  if (chat.isLoading || skills.isLoading) return <Centered />

  return (
    <FlatList
      data={skills.data ?? []}
      keyExtractor={(s) => s.id}
      contentContainerClassName={PAGE}
      renderItem={({ item }) => (
        <View className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <View className="flex-1">
            <Text className="text-base">{item.name}</Text>
            <Text className="text-sm text-muted-foreground">{item.publisher}</Text>
          </View>
          <IconButton icon="trash" label="Remove skill" className="size-5 text-destructive" onPress={() => remove.mutate(item.id)} />
        </View>
      )}
      ListEmptyComponent={
        <EmptyState
          icon={skills.error ? "alert-circle" : "zap"}
          title={skills.error ? "Couldn't load skills" : "No skills installed"}
          body={skills.error?.message}
        />
      }
      ListFooterComponent={
        <Button variant="outline" className="m-4" onPress={() => void Linking.openURL(`${api.baseUrl}/chat/${id}`)}>
          <Text>Add skills on the web app</Text>
        </Button>
      }
    />
  )
}
