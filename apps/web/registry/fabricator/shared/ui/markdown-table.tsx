"use client"

// What a Markdown table needs state for: Copy, and Expand for one wider than
// its column. The table itself is drawn by Markdown, on the server too.
import * as React from "react"
import { cn } from "cn"

import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { SyntaxHighlightCopy } from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const LazyViewer = React.lazy(async () => ({
  default: (await import("@/registry/bases/__base__/ui/markdown-viewer"))
    .MarkdownViewer,
}))

/** The cells with none of their styling, which a sheet or a document reads. */
function getTableHtml(table: HTMLTableElement | null | undefined) {
  if (!table) return ""
  const plain = document.createElement("table")
  for (const row of table.rows) {
    const plainRow = plain.insertRow()
    for (const cell of row.cells) {
      const plainCell = document.createElement(cell.tagName)
      plainCell.textContent = cell.textContent
      plainRow.append(plainCell)
    }
  }
  return plain.outerHTML
}

/**
 * A table's box, which scrolls sideways. Copy puts the Markdown on the
 * clipboard as text and the cells beside it, so a sheet gets cells.
 */
function MarkdownTableFrame({
  source,
  children,
}: {
  /** The table as it was written. */
  source: string
  children: React.ReactNode
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [isOpen, setOpen] = React.useState(false)
  const [hasOpened, setOpened] = React.useState(false)
  return (
    <div
      data-slot="markdown-table-frame"
      className="cn-markdown-table-frame relative"
    >
      <div
        ref={scrollRef}
        data-slot="markdown-table"
        className="cn-markdown-table"
      >
        {children}
      </div>
      <div
        data-slot="markdown-table-actions"
        className="cn-markdown-table-actions flex items-center"
      >
        <SyntaxHighlightCopy
          value={source}
          html={() => getTableHtml(scrollRef.current?.querySelector("table"))}
          aria-label="Copy table"
          className="cn-markdown-table-action"
        />
        <button
          type="button"
          aria-label="Expand table"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon-sm" }),
            "cn-markdown-table-action"
          )}
          onClick={() => {
            setOpened(true)
            setOpen(true)
          }}
        >
          <IconPlaceholder
            lucide="MaximizeIcon"
            tabler="IconMaximize"
            hugeicons="ArrowExpandIcon"
            phosphor="CornersOutIcon"
            remixicon="RiFullscreenLine"
          />
        </button>
      </div>
      {hasOpened ? (
        <React.Suspense fallback={null}>
          <LazyViewer title="Table" open={isOpen} onOpenChange={setOpen}>
            <div
              tabIndex={0}
              role="region"
              aria-label="Table"
              className="cn-markdown-table cn-markdown-viewer-table"
            >
              {children}
            </div>
          </LazyViewer>
        </React.Suspense>
      ) : null}
    </div>
  )
}

export { MarkdownTableFrame }
