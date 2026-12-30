import { createSampleBoards } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import {
  type Board,
  createId,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { type PropertyFile } from "@/registry/bases/__base__/lib/property-model"

// The one file to replace. It answers like a server would, from the sample in
// lib/boards-data: point these functions at yours, and the loading and failed
// states follow. A promise that rejects puts the person's change back.

const wait = (delay: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, delay))

/** Every board the person can open, with its cards. */
export async function loadBoards(): Promise<Board[]> {
  await wait(500)
  return createSampleBoards(new Date())
}

/** Keeps a new board, or everything about one that changed. */
export async function saveBoard(_board: Board): Promise<void> {
  await wait(250)
}

export async function deleteBoard(_boardId: string): Promise<void> {
  await wait(250)
}

/** A file on this device, as the picker or a drop gave it. */
export type LocalFile = {
  name: string
  type?: string
  size?: number
  /** Where it can be read: an object URL, or a phone's file address. */
  uri: string
}

/** Stores files and answers with their addresses. The sample keeps the local one. */
export async function storeFiles(
  files: readonly LocalFile[]
): Promise<PropertyFile[]> {
  await wait(250)
  return files.map(({ uri, ...file }) => ({
    id: createId(),
    url: uri,
    ...file,
  }))
}
