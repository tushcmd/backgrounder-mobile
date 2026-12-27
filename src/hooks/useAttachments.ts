import { useCallback, useState } from "react"
import { Alert } from "react-native"
import { addAttachments, type Attachment } from "@/lib/attachments"
import { describeError } from "@/lib/api"
import { pickFiles, pickPhotos } from "@/lib/pickers"

/** Pending attachments for a composer, plus the "Photos / Files" chooser. */
export function useAttachments() {
  const [items, setItems] = useState<Attachment[]>([])

  const add = useCallback(async (pick: () => Promise<Attachment[]>) => {
    try {
      const picked = await pick()
      if (!picked.length) return
      setItems((current) => {
        const next = addAttachments(current, picked)
        if (next.error) setTimeout(() => Alert.alert("Some files weren't added", next.error!), 0)
        return next.items
      })
    } catch (e) {
      Alert.alert("Couldn't attach", describeError(e))
    }
  }, [])

  const choose = useCallback(() => {
    Alert.alert("Attach", undefined, [
      { text: "Photos", onPress: () => void add(pickPhotos) },
      { text: "Files", onPress: () => void add(pickFiles) },
      { text: "Cancel", style: "cancel" },
    ])
  }, [add])

  const remove = useCallback((uri: string) => setItems((c) => c.filter((a) => a.uri !== uri)), [])
  const clear = useCallback(() => setItems([]), [])

  return { items, choose, remove, clear, restore: setItems }
}
