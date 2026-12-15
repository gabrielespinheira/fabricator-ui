// Stepper: where each step stands against the current one, and what it shows.

export type StepState = "complete" | "current" | "upcoming"

/** What a step's indicator draws: its number, a check, or the error mark. */
export type StepMark = "number" | "check" | "error"

/** Steps count from 1; `current` past the last step completes them all. */
export function getStepState(step: number, current: number): StepState {
  if (step < current) return "complete"
  if (step === current) return "current"
  return "upcoming"
}

/** An error outranks where the step stands: it needs the person's attention. */
export function getStepMark({
  state,
  invalid = false,
}: {
  state: StepState
  invalid?: boolean
}): StepMark {
  if (invalid) return "error"
  return state === "complete" ? "check" : "number"
}

/** Read after a step's number, since the mark alone is only a picture. */
export function getStepStatusLabel({
  state,
  invalid = false,
}: {
  state: StepState
  invalid?: boolean
}) {
  const mark = getStepMark({ state, invalid })
  if (mark === "error") return "has an error"
  if (mark === "check") return "done"
  return undefined
}

/** Whether pressing a step's trigger should move the stepper to it. */
export function canSelectStep({
  step,
  current,
  disabled = false,
}: {
  step: number
  current: number
  disabled?: boolean
}) {
  return !disabled && step !== current
}

/**
 * How many parts of the row a step takes. A narrow row keeps only the current
 * step's words, so that step takes three parts while the others keep one for
 * their mark (and bar). A step with no words never needs more than one.
 */
export function getStepGrow({
  state,
  isNarrow,
  hasContent = true,
}: {
  state: StepState
  isNarrow: boolean
  hasContent?: boolean
}) {
  return isNarrow && hasContent && state === "current" ? 3 : 1
}
