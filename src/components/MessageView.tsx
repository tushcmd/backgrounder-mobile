import { memo, useState } from "react"
import { Platform, Pressable, View } from "react-native"
import Markdown from "react-native-markdown-display"
import { Text } from "@/components/ui"
import { useTheme } from "@/lib/theme"
import type { ContentBlock, Message, ToolCall } from "@/lib/types"
import type { Theme } from "@/lib/theme"

/** Older messages may have only content + toolCalls; build blocks from those. */
function blocksOf(message: Message): ContentBlock[] {
  if (message.contentBlocks?.length) return message.contentBlocks
  const blocks: ContentBlock[] = []
  if (message.toolCalls?.length) blocks.push({ type: "tool_calls", toolCalls: message.toolCalls })
  if (message.content) blocks.push({ type: "text", text: message.content })
  return blocks
}

export const MessageView = memo(function MessageView({
  message,
  running,
}: {
  message: Message
  running: boolean
}) {
  // The markdown renderer takes its own style object, so it still reads colours
  // from theme.ts; everything else here uses Uniwind classes.
  const theme = useTheme()

  if (message.role === "user") {
    return (
      <View className="max-w-[85%] self-end rounded-2xl bg-muted px-3.5 py-2.5">
        <Text className="text-[15px] leading-[21px]" selectable>
          {message.content}
        </Text>
      </View>
    )
  }

  const blocks = blocksOf(message)
  return (
    <View className="gap-2">
      {blocks.map((block, i) =>
        block.type === "text" ? (
          <Markdown key={i} style={markdownStyles(theme, !!message.isError)}>
            {block.text}
          </Markdown>
        ) : (
          <ToolCallList key={i} toolCalls={block.toolCalls} />
        )
      )}
      {running && blocks.length === 0 ? <Text className="text-sm italic text-muted-foreground">Starting the agent…</Text> : null}
    </View>
  )
})

function ToolCallList({ toolCalls }: { toolCalls: ToolCall[] }) {
  return (
    <View className="gap-1.5 border-l-2 border-border pl-2.5">
      {toolCalls.map((call, i) => (
        <ToolCallRow key={i} call={call} />
      ))}
    </View>
  )
}

function ToolCallRow({ call }: { call: ToolCall }) {
  const [open, setOpen] = useState(false)
  const detail = call.output || call.fullSummary
  return (
    <Pressable onPress={() => detail && setOpen((o) => !o)} className="gap-1.5">
      <Text numberOfLines={open ? undefined : 1} className="text-sm text-muted-foreground">
        <Text className="font-semibold">{call.tool}</Text>
        {"  "}
        {call.summary}
      </Text>
      {open && detail ? (
        <Text selectable className="rounded-md bg-muted p-2 text-xs" style={{ fontFamily: MONO }}>
          {detail.length > 4000 ? `${detail.slice(0, 4000)}\n…` : detail}
        </Text>
      ) : null}
    </Pressable>
  )
}

function markdownStyles(theme: Theme, isError: boolean) {
  return {
    body: { color: isError ? theme.destructive : theme.foreground, fontSize: 15, lineHeight: 22 },
    code_inline: { backgroundColor: theme.muted, color: theme.foreground, borderWidth: 0, borderRadius: 4, paddingHorizontal: 3, paddingVertical: 0, fontFamily: MONO },
    fence: { backgroundColor: theme.muted, color: theme.foreground, borderColor: theme.border, borderRadius: 8, padding: 10, fontFamily: MONO },
    code_block: { backgroundColor: theme.muted, color: theme.foreground, borderColor: theme.border, borderRadius: 8, padding: 10, fontFamily: MONO },
    link: { color: theme.primary },
    blockquote: { backgroundColor: theme.muted, borderColor: theme.border },
    hr: { backgroundColor: theme.border },
  }
}

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" })
