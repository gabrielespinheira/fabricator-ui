// Where a file comes from here. The website's picker offers the person's own
// files; the app offers two from the sample: the revenue export the assistant
// reads, and the launch brief, which it answers as the website answers any
// other file, saying it can't read it.
import { SAMPLE_FILE } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-replies"
import { type ThreadAttachment } from "@/registry/bases/__base__/lib/thread-model"
import type { ChatInputFile } from "@/registry/native/ui/chat-input"

const UNITS: Record<string, number> = { B: 1, KB: 1024, MB: 1024 * 1024 }

/** "298 KB" in bytes, so formatFileSize prints it back the same. */
export function parseFileSize(size: string) {
  const [amount = "0", unit = "B"] = size.split(" ")
  return Math.round(Number(amount) * (UNITS[unit] ?? 1))
}

/** A file the sheet offers, as Chat Input takes it, with what it holds. */
export type AssistantSampleFile = ChatInputFile & { description: string }

export const ASSISTANT_SAMPLE_FILES: AssistantSampleFile[] = [
  {
    uri: `file:///${SAMPLE_FILE.name}`,
    name: SAMPLE_FILE.name,
    mimeType: "text/csv",
    size: SAMPLE_FILE.size ?? 0,
    description: "Revenue by account, July to September",
  },
  {
    uri: "file:///launch-brief.md",
    name: "launch-brief.md",
    mimeType: "text/markdown",
    size: parseFileSize("1 KB"),
    description: "The weekly reports launch",
  },
]

/** What a send carries: each file's name, size in bytes and type. */
export function toAssistantAttachments(
  files: readonly {
    id?: string
    name: string
    size?: number
    type?: string
  }[]
): ThreadAttachment[] {
  return files.map((file) => ({
    ...(file.id ? { id: file.id } : {}),
    name: file.name,
    size: file.size,
    ...(file.type ? { mediaType: file.type } : {}),
  }))
}
