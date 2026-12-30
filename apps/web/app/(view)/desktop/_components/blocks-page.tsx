"use client"

import {
  BLOCK_CATEGORIES,
  type BlockSummary,
  filterBlocks,
} from "@/lib/block-gallery"
import { getBlockLayout } from "@/lib/block-page"
import { SITE_STYLE_NAME } from "@/lib/site-style"
import { BlockSkeleton } from "@/components/fabricator/block-skeleton"
import { FramePreview } from "@/components/fabricator/frame-preview"
import { AppShellPageTitle } from "@/styles/base-fabricator/ui/app-shell"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"

/** The website's filters, as sections. */
function getBlockSections(blocks: readonly BlockSummary[]) {
  return BLOCK_CATEGORIES.map(({ id, title }) => ({
    title,
    blocks: filterBlocks(blocks, id),
  })).filter((section) => section.blocks.length > 0)
}

/** Every app block, each opening in a tab of its own. */
export function BlocksPage({
  blocks,
  onOpen,
}: {
  blocks: readonly BlockSummary[]
  onOpen: (name: string) => void
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <AppShellPageTitle>Blocks</AppShellPageTitle>
        <p className="text-muted-foreground">
          Whole apps built from the components, each running in a tab.
        </p>
      </div>
      {getBlockSections(blocks).map((section) => (
        <section
          key={section.title}
          aria-label={section.title}
          className="flex flex-col gap-3"
        >
          <h2 className="font-medium">{section.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {section.blocks.map(({ name, title, summary }) => (
              <Item
                key={name}
                variant="muted"
                render={<button type="button" onClick={() => onOpen(name)} />}
              >
                <ItemContent>
                  <ItemTitle>{title}</ItemTitle>
                  <ItemDescription>{summary}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

/** One block, filling the tab. It has an App Shell, so it gets its own page. */
export function BlockTab({ block }: { block: BlockSummary }) {
  return (
    <FramePreview
      src={`/view/${SITE_STYLE_NAME}/${block.name}`}
      title={block.title}
      minWidth={0}
      placeholder={<BlockSkeleton layout={getBlockLayout(block.categories)} />}
    />
  )
}
