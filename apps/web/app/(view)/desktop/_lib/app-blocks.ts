import { type BlockSummary, getBlockCategory } from "@/lib/block-gallery"
import { BLOCKS } from "@/app/(app)/blocks/_lib/block-list"

/** The blocks a window can hold: landing pages are for the web. */
export const APP_BLOCKS: BlockSummary[] = BLOCKS.filter(
  (block) => getBlockCategory(block)?.id !== "marketing"
)
