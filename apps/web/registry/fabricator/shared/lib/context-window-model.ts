// What Context Window decides without drawing anything: how full the
// model's window is, each category's share of it, and how a count reads.
// Its levels are the composer meter's, so the panel and the ring agree.
import { formatTokenCount, getChatInputContextLevel } from "./chat-input-model"
import { getMeterShares } from "./segmented-meter-model"

type ContextItem = { id: string; label: string; tokens: number }

type ContextCategory = {
  id: string
  label: string
  tokens: number
  /** Counted locally until the provider reports usage. */
  estimated?: boolean
  /** What the category holds, such as files, each removable. */
  items?: ContextItem[]
}

type ContextLevel = ReturnType<typeof getChatInputContextLevel>

type ContextUsage = {
  used: number
  isEstimated: boolean
  free: number | undefined
  percent: number | undefined
  level: ContextLevel
  /** Each category's share of the window, in percent. */
  shares: number[]
}

/** How full the window is. Without a `limit`, only the total is known. */
function getContextUsage(
  categories: readonly ContextCategory[],
  limit?: number
): ContextUsage {
  const used = categories.reduce((sum, category) => sum + category.tokens, 0)
  const isEstimated = categories.some((category) => category.estimated)
  if (limit === undefined) {
    return {
      used,
      isEstimated,
      free: undefined,
      percent: undefined,
      level: "calm",
      shares: [],
    }
  }
  const fraction = Math.min(1, used / limit)
  return {
    used,
    isEstimated,
    free: Math.max(limit - used, 0),
    percent: Math.round(fraction * 100),
    level: getChatInputContextLevel(fraction),
    shares: getMeterShares(
      categories.map((category) => ({ value: category.tokens })),
      limit
    ),
  }
}

/** A count as the meter writes it, with "~" while it's an estimate. */
function formatContextTokens(tokens: number, isEstimated = false) {
  return `${isEstimated ? "~" : ""}${formatTokenCount(tokens)}`
}

export {
  formatContextTokens,
  getContextUsage,
  type ContextCategory,
  type ContextItem,
  type ContextLevel,
  type ContextUsage,
}
