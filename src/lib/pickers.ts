// Native pickers for photos and files. Kept apart from attachments.ts so the
// rules there can be tested without native modules.

import * as DocumentPicker from "expo-document-picker"
import * as ImagePicker from "expo-image-picker"
import { MAX_FILES, normalizeAttachment, type Attachment } from "./attachments"

export async function pickPhotos(): Promise<Attachment[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: true,
    selectionLimit: MAX_FILES,
    // Phone photos are often several MB; compress so they fit the 4 MB limit.
    quality: 0.7,
  })
  if (result.canceled) return []
  return result.assets.map((a, i) => normalizeAttachment({ uri: a.uri, name: a.fileName ?? undefined, mimeType: a.mimeType, size: a.fileSize }, i))
}

export async function pickFiles(): Promise<Attachment[]> {
  const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, type: "*/*" })
  if (result.canceled) return []
  return result.assets.map((a, i) => normalizeAttachment({ uri: a.uri, name: a.name, mimeType: a.mimeType, size: a.size }, i))
}
