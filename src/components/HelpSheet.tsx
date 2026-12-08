import { Linking, ScrollView } from "react-native"
import { BottomSheet, SheetRow } from "@/components/BottomSheet"
import type { IconName } from "@/components/icons"
import { Text } from "@/components/rn/text"

const REPO = "https://github.com/jamesmurdza/background-agents"
const LINKS: { label: string; icon: IconName; href: string }[] = [
  { label: "Documentation", icon: "book-open", href: "https://docs.backgrounder.dev" },
  { label: "Report a bug", icon: "bug", href: `${REPO}/issues/new?template=bug_report.md` },
  { label: "Request a feature", icon: "sparkles", href: `${REPO}/issues/new?template=feature_request.md` },
  { label: "GitHub repo", icon: "external-link", href: REPO },
  { label: "Email support", icon: "mail", href: "mailto:james@backgrounder.dev" },
]

export function HelpSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <BottomSheet visible={visible} title="Help" onClose={onClose}>
      <ScrollView contentContainerClassName="pb-2">
        <Text className="p-4 text-sm leading-5 text-muted-foreground">
          {
            "Describe what you want built or changed and send it. An agent works on it in the background, in its own sandbox and on its own branch.\n\nTap ⋮ in the header for git actions like merge, rebase, squash and opening a PR."
          }
        </Text>
        {LINKS.map((l) => (
          <SheetRow key={l.label} icon={l.icon} label={l.label} onPress={() => void Linking.openURL(l.href)} />
        ))}
      </ScrollView>
    </BottomSheet>
  )
}
