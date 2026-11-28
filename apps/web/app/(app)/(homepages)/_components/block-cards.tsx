import Image from "next/image"
import Link from "next/link"

import { cn } from "@/lib/utils"
import { BLOCKS } from "@/app/(app)/blocks/_lib/block-list"
import { blockPreviews } from "@/app/(app)/blocks/_lib/block-previews"

const THEMES = [
  { theme: "light", className: "dark:hidden" },
  { theme: "dark", className: "hidden dark:block" },
] as const

export type BlockCardData = {
  name: string
  title: string
  summary: string
  previews: { light: string; dark: string }
}

/** The named blocks with their captured pictures, in the order given. */
export function getBlockCards(names: readonly string[]): BlockCardData[] {
  return names.map((name) => {
    const block = BLOCKS.find((candidate) => candidate.name === name)
    const previews = blockPreviews[name]
    if (!block || !previews) throw new Error(`Unknown block: ${name}`)
    return {
      name,
      title: block.title,
      summary: block.summary,
      previews: { light: previews.light.src, dark: previews.dark.src },
    }
  })
}

// A screen block's first fold, its title and one line; links to its page.
export function BlockPictureCard({
  block,
  sizes,
  className,
}: {
  block: BlockCardData
  sizes: string
  className?: string
}) {
  return (
    <Link
      href={`/blocks/${block.name}`}
      className={cn(
        "group/block flex flex-col gap-3 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
        className
      )}
    >
      <span className="relative block aspect-video overflow-hidden rounded-xl bg-surface-3 shadow-surface-3 transition-[translate,box-shadow] duration-feedback ease-feedback group-hover/block:-translate-y-0.5 group-hover/block:shadow-surface-4 dark:after:absolute dark:after:inset-0 dark:after:rounded-[inherit] dark:after:shadow-[inset_0_0_0_1px_var(--dm-ring-high)]">
        {THEMES.map(({ theme, className: themeClassName }) => (
          <Image
            key={theme}
            src={block.previews[theme]}
            alt=""
            width={1280}
            height={720}
            sizes={sizes}
            className={cn("size-full object-cover", themeClassName)}
          />
        ))}
      </span>
      <span className="flex flex-col gap-0.5 px-1">
        <span className="text-[14px] font-medium">{block.title}</span>
        <span className="text-[13px] text-muted-foreground">
          {block.summary}
        </span>
      </span>
    </Link>
  )
}
