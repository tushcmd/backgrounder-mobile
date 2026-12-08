// Rename and delete, shared by the header's title menu and the sidebar rows.

import { useState } from "react"
import { Alert } from "react-native"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/rn/alert-dialog"
import { Button } from "@/components/rn/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/rn/dialog"
import { Input } from "@/components/rn/input"
import { Text } from "@/components/rn/text"
import { useDeleteChat, useUpdateChat } from "@/hooks/queries"
import { chatTitle } from "@/lib/chat-tree"
import { warn } from "@/lib/haptics"
import type { ChatSummary } from "@/lib/types"

export function RenameDialog({ chat, onClose }: { chat: ChatSummary | null; onClose: () => void }) {
  // Held here, not in the form: the form unmounts on save and would drop the error alert.
  const update = useUpdateChat()
  const rename = (id: string, displayName: string) => {
    update.mutate({ id, patch: { displayName } }, { onError: (e) => Alert.alert("Couldn't rename", e.message) })
    onClose()
  }
  return (
    <Dialog open={!!chat} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[320px]">{chat ? <RenameForm key={chat.id} chat={chat} onRename={rename} onClose={onClose} /> : null}</DialogContent>
    </Dialog>
  )
}

function RenameForm({
  chat,
  onRename,
  onClose,
}: {
  chat: ChatSummary
  onRename: (id: string, name: string) => void
  onClose: () => void
}) {
  const [name, setName] = useState(chat.displayName ?? "")
  const save = () => {
    if (name.trim()) onRename(chat.id, name.trim())
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>Rename chat</DialogTitle>
      </DialogHeader>
      <Input value={name} onChangeText={setName} autoFocus placeholder="Chat name" onSubmitEditing={save} returnKeyType="done" />
      <DialogFooter>
        <Button variant="outline" onPress={onClose}>
          <Text>Cancel</Text>
        </Button>
        <Button onPress={save} disabled={!name.trim()}>
          <Text>Rename</Text>
        </Button>
      </DialogFooter>
    </>
  )
}

export function DeleteDialog({
  chat,
  onClose,
  onDeleted,
}: {
  chat: ChatSummary | null
  onClose: () => void
  onDeleted?: (ids: string[]) => void
}) {
  const remove = useDeleteChat()
  return (
    <AlertDialog open={!!chat} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent className="w-[320px]">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete chat?</AlertDialogTitle>
          <AlertDialogDescription>
            {`"${chat ? chatTitle(chat) : ""}" and any chats branched from it will be permanently deleted.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>
            <Text>Cancel</Text>
          </AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive"
            onPress={() => {
              if (!chat) return
              warn()
              remove.mutate(chat.id, {
                onSuccess: (ids) => onDeleted?.(ids),
                onError: (e) => Alert.alert("Couldn't delete", e.message),
              })
            }}
          >
            <Text className="text-white">Delete</Text>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
