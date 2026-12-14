import { getDocsExplorerPages } from "@/lib/docs-explorer-pages"
import { source } from "@/lib/source"
import { DocsAppShell } from "@/components/fabricator/docs-app-shell"

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <DocsAppShell tree={source.pageTree} pages={getDocsExplorerPages()}>
      {children}
    </DocsAppShell>
  )
}
