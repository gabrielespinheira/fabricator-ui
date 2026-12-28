// Server only: the icon catalog is large, so pages read these numbers and pass
// them to client sections as props.
import {
  brandCatalog,
  duotoneCatalog,
  emojiCatalog,
  fileCatalog,
  fillCatalog,
  outlineCatalog,
} from "@fabricator-ui/icons/catalog"

import { BLOCKS } from "@/app/(app)/blocks/_lib/block-list"

export const HOMEPAGE_FACTS = {
  components: "100+",
  screens: BLOCKS.length,
  icons: outlineCatalog.length,
  fillIcons: fillCatalog.length,
  duotoneIcons: duotoneCatalog.length,
  brandIcons: brandCatalog.length,
  fileIcons: fileCatalog.length,
  emoji: emojiCatalog.length,
  sounds: 32,
  surfaceLevels: 8,
  bases: 3,
}

export type HomepageFacts = typeof HOMEPAGE_FACTS

export function formatCount(value: number) {
  return value.toLocaleString("en")
}
