import { Suspense } from "react"

import { getDocsExplorerPages } from "@/lib/docs-explorer-pages"
import { source } from "@/lib/source"
import { DocsAppShell } from "@/components/fabricator/docs-app-shell"
import {
  AppShell,
  AppShellContent,
  AppShellMain,
} from "@/styles/base-fabricator/ui/app-shell"

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense
      fallback={
        <div data-slot="docs-shell">
          <AppShell storage={null}>
            <AppShellMain>
              <AppShellContent>{children}</AppShellContent>
            </AppShellMain>
          </AppShell>
        </div>
      }
    >
      <DocsAppShell tree={source.pageTree} pages={getDocsExplorerPages()}>
        {children}
      </DocsAppShell>
    </Suspense>
  )
}
