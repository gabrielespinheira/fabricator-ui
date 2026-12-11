import { FileTree } from "@/styles/base-fabricator/ui/file-tree"

import { mountFixture } from "./mount"

const nodes = Array.from({ length: 5_000 }, (_, index) => ({
  id: `file-${index + 1}`,
  name: `File ${index + 1}.tsx`,
}))
const folders = [{ id: "folder", name: "Project files", children: nodes }]

function renderIcon() {
  window.__perf.renders += 1
  return <span aria-hidden>▧</span>
}

mountFixture({
  tree: () => (
    <FileTree nodes={nodes} renderIcon={renderIcon} style={{ height: 360 }} />
  ),
  folder: () => (
    <FileTree
      nodes={folders}
      defaultExpandedIds={["folder"]}
      renderIcon={renderIcon}
      style={{ height: 360 }}
    />
  ),
})
