// `?stage` centres an example on the theme's ground, so a screen recording of
// the page frames the component with nothing around it. `?stage=24rem` also
// fixes its width, as a docs preview would.

const STAGE_WIDTH = /^\d+(\.\d+)?(px|rem)$/

export type Stage = { width: string | undefined }

export class InvalidStageWidthError extends Error {
  constructor(value: string) {
    super(`?stage takes a width in px or rem, not "${value}".`)
    this.name = "InvalidStageWidthError"
  }
}

export function parseStage(value: string | string[] | undefined): Stage | null {
  const first = Array.isArray(value) ? value[0] : value
  if (first === undefined) return null
  if (first === "") return { width: undefined }
  if (!STAGE_WIDTH.test(first)) throw new InvalidStageWidthError(first)
  return { width: first }
}
