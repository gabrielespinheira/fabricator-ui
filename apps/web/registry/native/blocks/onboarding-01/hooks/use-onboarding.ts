import * as React from "react"

import {
  getNextStep,
  getPreviousStep,
  type OnboardingAnswers,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import {
  readDraft,
  writeDraft,
} from "@/registry/native/blocks/onboarding-01/lib/onboarding-draft"

// The website's hook on a phone: no URL holds the step and no tab holds the
// answers, so both are one draft. It outlives the screen by itself, and the
// app too once `draft` and `onDraftChange` read and write your storage.
let memory: string | null = null

export type OnboardingDraftProps = {
  /** A draft your storage kept. Read it before the screen opens. */
  draft?: string | null
  /** Called with each change to keep, and with null once it is finished. */
  onDraftChange?: (draft: string | null) => void
}

export function useOnboarding(
  email: string,
  { draft, onDraftChange }: OnboardingDraftProps = {}
) {
  const [{ answers, step, isBackward }, setState] = React.useState(() => ({
    ...readDraft(draft ?? memory, email),
    isBackward: false,
  }))
  const text = writeDraft({ answers, step })
  const keep = React.useEffectEvent((next: string | null) => {
    memory = next
    onDraftChange?.(next)
  })
  React.useEffect(() => keep(text), [text])

  return {
    answers,
    step,
    isBackward,
    setAnswers: (patch: Partial<OnboardingAnswers>) =>
      setState((current) => ({
        ...current,
        answers: { ...current.answers, ...patch },
      })),
    goNext: () =>
      setState((current) => ({
        ...current,
        step: getNextStep(current.step, current.answers),
        isBackward: false,
      })),
    goBack: () =>
      setState((current) => {
        const previous = getPreviousStep(current.step, current.answers)
        return previous
          ? { ...current, step: previous, isBackward: true }
          : current
      }),
    /** The workspace exists: the next visit starts a new one. */
    forget: () => {
      memory = null
      onDraftChange?.(null)
    },
  }
}
