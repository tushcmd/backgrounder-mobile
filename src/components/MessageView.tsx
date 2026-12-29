import { memo, useState } from "react"
import { Platform, Pressable, View } from "react-native"
import Markdown from "react-native-markdown-display"
import { CodeBlock } from "@/components/CodeBlock"
import { Glyph } from "@/components/icons"
import { Text } from "@/components/rn/text"
import { useCSSVariable } from "uniwind"
import type { ContentBlock, Message, ToolCall } from "@/lib/types"
import { MONO, cn } from "@/lib/utils"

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
  // The markdown library takes a style object, so it gets its colours from the
  // theme variables; everything else here uses Uniwind classes.
  const colors = useCSSVariable(["--color-foreground", "--color-destructive", "--color-muted", "--color-border", "--color-primary"]) as string[]

  // Results of merge / rebase / PR etc. are status lines, not chat bubbles.
  if (message.messageType === "git-operation") {
    return (
      <View className="flex-row items-center gap-2">
        <Glyph
          name={message.isError ? "alert-circle" : "check-circle"}
          className={cn("size-4", message.isError ? "text-destructive" : "text-success")}
        />
        <Text selectable className="flex-1 text-sm text-muted-foreground">
          {message.content}
        </Text>
      </View>
    )
  }

  if (message.role === "user") {
    return (
      <View className="max-w-[85%] gap-2 self-end rounded-2xl bg-muted px-3.5 py-2.5">
        {message.uploadedFiles?.length ? (
          <View className="flex-row flex-wrap gap-1.5">
            {message.uploadedFiles.map((path, i) => (
              <View key={`${path}-${i}`} className="max-w-full flex-row items-center gap-1.5 rounded-md bg-background/60 px-2 py-1">
                <Glyph name="file-text" className="size-3.5 text-muted-foreground" />
                <Text numberOfLines={1} className="shrink text-xs">
                  {path.split("/").pop()}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {message.content ? (
          <Text className="text-[15px] leading-[21px]" selectable>
            {message.content}
          </Text>
        ) : null}
      </View>
    )
  }

  const blocks = blocksOf(message)
  return (
    <View className="gap-2">
      {blocks.map((block, i) =>
        block.type === "text" ? (
          <Markdown key={i} style={markdownStyles(colors, !!message.isError)} rules={codeRules}>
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

// Fenced and indented code blocks get syntax colours; inline code keeps the library's look.
const codeRules = {
  fence: (node: { key: string; content: string; sourceInfo?: string }) => (
    <CodeBlock key={node.key} code={node.content} lang={node.sourceInfo} />
  ),
  code_block: (node: { key: string; content: string }) => <CodeBlock key={node.key} code={node.content} />,
}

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
        <Text selectable className={cn("rounded-md bg-muted p-2 text-xs", MONO)}>
          {detail.length > 4000 ? `${detail.slice(0, 4000)}\n…` : detail}
        </Text>
      ) : null}
    </Pressable>
  )
}

function markdownStyles([foreground, destructive, muted, border, primary]: string[], isError: boolean) {
  const mono = Platform.select({ ios: "Menlo", default: "monospace" })
  return {
    body: { color: isError ? destructive : foreground, fontSize: 15, lineHeight: 22 },
    code_inline: { backgroundColor: muted, color: foreground, borderWidth: 0, borderRadius: 4, paddingHorizontal: 3, paddingVertical: 0, fontFamily: mono },
    fence: { backgroundColor: muted, color: foreground, borderColor: border, borderRadius: 8, padding: 10, fontFamily: mono },
    code_block: { backgroundColor: muted, color: foreground, borderColor: border, borderRadius: 8, padding: 10, fontFamily: mono },
    link: { color: primary },
    blockquote: { backgroundColor: muted, borderColor: border },
    hr: { backgroundColor: border },
  }
}

