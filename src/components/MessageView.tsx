import { memo, useState } from "react"
import { Platform, Pressable, StyleSheet, Text, View } from "react-native"
import Markdown from "react-native-markdown-display"
import type { Theme } from "@/lib/theme"
import { useTheme } from "@/lib/theme"
import type { ContentBlock, Message, ToolCall } from "@/lib/types"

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
  const theme = useTheme()

  if (message.role === "user") {
    return (
      <View style={[styles.userBubble, { backgroundColor: theme.muted }]}>
        <Text style={[styles.userText, { color: theme.foreground }]} selectable>
          {message.content}
        </Text>
      </View>
    )
  }

  const blocks = blocksOf(message)
  return (
    <View style={styles.assistant}>
      {blocks.map((block, i) =>
        block.type === "text" ? (
          <Markdown key={i} style={markdownStyles(theme, !!message.isError)}>
            {block.text}
          </Markdown>
        ) : (
          <ToolCallList key={i} toolCalls={block.toolCalls} />
        )
      )}
      {running && blocks.length === 0 ? (
        <Text style={[styles.thinking, { color: theme.mutedForeground }]}>Starting the agent…</Text>
      ) : null}
    </View>
  )
})

function ToolCallList({ toolCalls }: { toolCalls: ToolCall[] }) {
  const theme = useTheme()
  return (
    <View style={[styles.tools, { borderColor: theme.border }]}>
      {toolCalls.map((call, i) => (
        <ToolCallRow key={i} call={call} theme={theme} />
      ))}
    </View>
  )
}

function ToolCallRow({ call, theme }: { call: ToolCall; theme: Theme }) {
  const [open, setOpen] = useState(false)
  const detail = call.output || call.fullSummary
  return (
    <Pressable onPress={() => detail && setOpen((o) => !o)} style={styles.toolRow}>
      <Text numberOfLines={open ? undefined : 1} style={{ color: theme.mutedForeground, fontSize: 13 }}>
        <Text style={{ color: theme.foreground, fontWeight: "600" }}>{call.tool}</Text>
        {"  "}
        {call.summary}
      </Text>
      {open && detail ? (
        <Text selectable style={[styles.toolOutput, { color: theme.foreground, backgroundColor: theme.muted }]}>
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

const styles = StyleSheet.create({
  userBubble: { alignSelf: "flex-end", maxWidth: "85%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  userText: { fontSize: 15, lineHeight: 21 },
  assistant: { gap: 8 },
  thinking: { fontStyle: "italic", fontSize: 14 },
  tools: { borderLeftWidth: 2, paddingLeft: 10, gap: 6 },
  toolRow: { gap: 6 },
  toolOutput: { fontFamily: MONO, fontSize: 12, padding: 8, borderRadius: 6 },
})
