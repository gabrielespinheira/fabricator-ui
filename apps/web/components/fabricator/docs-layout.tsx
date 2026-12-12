import { getDocsExplorerPages } from "@/lib/docs-explorer-pages"
import type { DocsScope } from "@/lib/docs-scope"
import { source } from "@/lib/source"
import { DocsAppShell } from "@/components/fabricator/docs-app-shell"

export function DocsLayout({
  children,
  scope,
}: {
  scope: DocsScope
  children: React.ReactNode
}) {
  const tree = {
    ...source.pageTree,
    children: source.pageTree.children.filter(
      (group) => (group.$id === "composite") === (scope === "composite")
    ),
  }
  return (
    <DocsAppShell tree={tree} pages={getDocsExplorerPages(scope)} scope={scope}>
      {children}
    </DocsAppShell>
  )
}
