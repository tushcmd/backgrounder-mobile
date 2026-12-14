// The frame shared by the new-chat and chat screens: header, slide-in sidebar,
// search, help, and a keyboard-aware body.

import { useCallback, useState, type ReactNode } from "react"
import { Keyboard, View } from "react-native"
import { AppHeader } from "@/components/AppHeader"
import { DeleteDialog, RenameDialog } from "@/components/ChatDialogs"
import { HelpSheet } from "@/components/HelpSheet"
import { KeyboardAvoidingView } from "@/components/keyboard"
import { SearchOverlay } from "@/components/SearchOverlay"
import { Sidebar } from "@/components/Sidebar"
import { openNewChat } from "@/lib/nav"
import type { ChatSummary } from "@/lib/types"

export function Shell({ chat, onCommands, children }: { chat?: ChatSummary; onCommands?: () => void; children: ReactNode }) {
  const [menu, setMenu] = useState(false)
  const [search, setSearch] = useState(false)
  const [help, setHelp] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const closeMenu = useCallback(() => setMenu(false), [])

  return (
    <View className="flex-1 bg-background">
      {/* The header sits inside so the keyboard offset is measured from the top of the screen. */}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        <AppHeader
          chat={chat}
          onMenu={() => {
            Keyboard.dismiss()
            setMenu(true)
          }}
          onHelp={() => setHelp(true)}
          onCommands={onCommands}
          onRename={() => setRenaming(true)}
          onDelete={() => setDeleting(true)}
        />
        {children}
      </KeyboardAvoidingView>
      <Sidebar
        open={menu}
        onClose={closeMenu}
        onSearch={() => setSearch(true)}
        currentChatId={chat?.id}
        onCurrentDeleted={openNewChat}
        onHelp={() => setHelp(true)}
      />
      <SearchOverlay visible={search} onClose={() => setSearch(false)} />
      <HelpSheet visible={help} onClose={() => setHelp(false)} />
      <RenameDialog chat={renaming && chat ? chat : null} onClose={() => setRenaming(false)} />
      <DeleteDialog chat={deleting && chat ? chat : null} onClose={() => setDeleting(false)} onDeleted={openNewChat} />
    </View>
  )
}
