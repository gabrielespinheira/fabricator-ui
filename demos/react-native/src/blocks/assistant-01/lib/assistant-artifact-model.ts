// The shared artifact model, with money drawn in a way Hermes can. The
// website writes "$348K" with Intl's compact notation, which Hermes ignores:
// it printed "$348,000" and "$1,497,600.00". The same short form is built
// here by hand; everything else is the shared model's.
import {
  formatArtifactValue as formatSharedValue,
  type AssistantArtifactFormat,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"

export {
  getArtifactChartData,
  isEndAligned,
  toArtifactCsv,
  toArtifactFileName,
  toArtifactText,
  type AssistantArtifact,
  type AssistantArtifactColumn,
  type AssistantArtifactFormat,
  type AssistantArtifactRow,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"

const MILLION = 1_000_000
const THOUSAND = 1_000

/** "$348K" and "$1.50M", as the website's compact currency writes them. */
function formatMoney(value: number) {
  const size = Math.abs(value)
  const [divisor, suffix, digits] =
    size >= MILLION
      ? [MILLION, "M", 2]
      : size >= THOUSAND
        ? [THOUSAND, "K", 0]
        : [1, "", 0]
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value / divisor)
  return `${amount}${suffix}`
}

export function formatArtifactValue(
  value: string | number | undefined,
  format: AssistantArtifactFormat
) {
  if (format === "money" && typeof value === "number") return formatMoney(value)
  return formatSharedValue(value, format)
}
