// Where a file comes from here. The website's file picker offers the person's
// own files; the app offers the ones the sample mail carries, each once, as
// File Upload takes them: a name, a type, a size and an address.
import { MAIL_THREADS } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-data"
import {
  formatFileSize,
  type MailAttachment,
  type MailThread,
} from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import type { FileUploadFile } from "@/registry/native/ui/file-upload"

/** A file going out with a reply or a new message. */
export type MailFile = FileUploadFile

/** The website's limit for one file. */
export const MAX_FILE_SIZE = 25 * 1024 * 1024

const UNITS: Record<string, number> = { B: 1, KB: 1024, MB: 1024 * 1024 }

const TYPES: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
  png: "image/png",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
}

/** "1.8 MB" in bytes, so formatFileSize prints it back the same. */
export function parseFileSize(size: string) {
  const [amount = "0", unit = "B"] = size.split(" ")
  return Math.round(Number(amount) * (UNITS[unit] ?? 1))
}

/** The files the sample threads carry, each once, in the order they appear. */
export function getSampleFiles(threads: MailThread[]): MailFile[] {
  const attachments = threads.flatMap((thread) =>
    thread.messages.flatMap((message) => message.attachments ?? [])
  )
  return attachments
    .filter(
      (attachment, index) =>
        attachments.findIndex(({ name }) => name === attachment.name) === index
    )
    .map(({ name, size }) => ({
      uri: `file:///${name}`,
      name,
      type: TYPES[name.split(".").at(-1) ?? ""] ?? "application/octet-stream",
      size: parseFileSize(size),
    }))
}

export const MAIL_SAMPLE_FILES = getSampleFiles(MAIL_THREADS)

/** Splits picked files into the ones that fit and the first that doesn't. */
export function checkMailFiles(files: readonly MailFile[]) {
  const tooLarge = files.find((file) => file.size > MAX_FILE_SIZE)
  return {
    accepted: files.filter((file) => file.size <= MAX_FILE_SIZE),
    error: tooLarge ? `${tooLarge.name} is over the 25 MB limit.` : undefined,
  }
}

/** What a send carries: each file's name, and its size as a thread shows it. */
export function toMailAttachments(
  files: readonly MailFile[]
): MailAttachment[] {
  return files.map((file) => ({
    name: file.name,
    size: formatFileSize(file.size),
  }))
}

// The website's model keeps a reply's files as the browser's File, which
// React Native doesn't make. The model only holds them for the reply, so the
// sample files ride along in their place and come back out as they went in.

export function toDraftFiles(files: readonly MailFile[]): readonly File[] {
  return files as unknown as readonly File[]
}

export function fromDraftFiles(files: readonly File[] | undefined): MailFile[] {
  return [...((files ?? []) as unknown as readonly MailFile[])]
}
