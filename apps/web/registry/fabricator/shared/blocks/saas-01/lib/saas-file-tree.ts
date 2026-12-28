import {
  getFileName,
  type SaasFile,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { type FileTreeNode } from "@/registry/bases/__base__/lib/file-tree-model"

type Folder = { files: SaasFile[]; folders: Map<string, Folder> }

const createFolder = (): Folder => ({ files: [], folders: new Map() })

/** The repository as a tree, with what differs from the main branch marked. */
export function getFileTree(files: readonly SaasFile[]): FileTreeNode[] {
  const root = createFolder()
  for (const file of files) {
    let folder = root
    for (const name of file.path.split("/").slice(0, -1)) {
      const next = folder.folders.get(name) ?? createFolder()
      folder.folders.set(name, next)
      folder = next
    }
    folder.files.push(file)
  }
  return toNodes(root, "")
}

function toNodes(folder: Folder, parent: string): FileTreeNode[] {
  const folders = [...folder.folders].map(([name, entry]): FileTreeNode => {
    const id = `${parent}${name}`
    return { id, name, children: toNodes(entry, `${id}/`) }
  })
  const files = folder.files.map(({ path, main, saved }): FileTreeNode => ({
    id: path,
    name: getFileName(path),
    status: main === null ? "added" : main === saved ? undefined : "modified",
  }))
  const byName = (a: FileTreeNode, b: FileTreeNode) =>
    a.name.localeCompare(b.name)
  return [...folders.toSorted(byName), ...files.toSorted(byName)]
}
