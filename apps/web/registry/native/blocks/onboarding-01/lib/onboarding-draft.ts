import {
  getDefaultAnswers,
  type OnboardingAnswers,
  type OnboardingStep,
  parseAnswers,
  resolveStep,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"

// The answers and the step as one text, for whatever storage the app has. The
// website keeps the step in the URL instead.

type OnboardingDraft = { answers: OnboardingAnswers; step: OnboardingStep }

export function writeDraft({ answers, step }: OnboardingDraft) {
  return JSON.stringify({ ...answers, step })
}

function readStep(text: string | null): unknown {
  if (text === null) return undefined
  try {
    return (JSON.parse(text) as { step?: unknown } | null)?.step
  } catch {
    return undefined
  }
}

/** Where someone left, or the first question that still needs an answer. */
export function readDraft(text: string | null, email: string): OnboardingDraft {
  const answers = parseAnswers(text, getDefaultAnswers(email))
  const step = readStep(text)
  return {
    answers,
    step: resolveStep(typeof step === "string" ? step : "use", answers),
  }
}
