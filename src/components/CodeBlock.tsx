import { useMemo } from "react"
import { ScrollView, Text as SpanText } from "react-native"
import { useUniwind } from "uniwind"
import { Text } from "@/components/rn/text"
import { DARK, highlightCode, LIGHT } from "@/lib/highlight"
import { cn, MONO } from "@/lib/utils"

/** A fenced code block in chat, with syntax colours and sideways scrolling for long lines. */
export function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const { theme } = useUniwind()
  const palette = theme === "dark" ? DARK : LIGHT
  const text = code.replace(/\n$/, "")
  const spans = useMemo(() => highlightCode(text, lang), [text, lang])
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="my-1 rounded-lg border border-border bg-muted">
      <Text selectable className={cn("px-2.5 py-2 text-[13px] leading-[19px]", MONO)}>
        {spans.map((s, i) =>
          s.scope ? (
            // Plain React Native Text so a span inherits the block's size; the themed Text would reset it.
            <SpanText key={i} style={{ color: palette[s.scope], fontStyle: s.scope === "comment" ? "italic" : "normal" }}>
              {s.text}
            </SpanText>
          ) : (
            s.text
          )
        )}
      </Text>
    </ScrollView>
  )
}
