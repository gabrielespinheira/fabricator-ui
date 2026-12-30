"use client"

import * as React from "react"

import { useOnboardingSources } from "@/registry/bases/__base__/blocks/onboarding-01/hooks/use-onboarding-sources"
import {
  OPTIONAL_STEPS,
  PEEK_STEPS,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-copy"
import {
  getMove,
  getStepIssue,
  type OnboardingAnswers,
  type OnboardingQuestion,
  type OnboardingStep,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"

// Swap the timer for the call that creates the workspace.
const CREATE_TIME = 1100

/**
 * What Continue does on each step: it moves on, says what is missing, opens
 * the answer the review still needs, or creates the workspace.
 */
export function useOnboardingFlow({
  email,
  answers,
  step,
  setAnswers,
  goNext,
  goBack,
  onBlocked,
}: {
  email: string
  answers: OnboardingAnswers
  step: OnboardingStep
  setAnswers: (patch: Partial<OnboardingAnswers>) => void
  goNext: () => void
  goBack: () => void
  /** A try to continue that an answer stopped: point at the answer. */
  onBlocked: () => void
}) {
  const sources = useOnboardingSources(answers.sources, (connected) =>
    setAnswers({ sources: connected })
  )
  const [triedStep, setTriedStep] = React.useState<OnboardingStep | null>(null)
  const [editing, setEditing] = React.useState<OnboardingQuestion | null>(null)
  const [isCreating, setCreating] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])

  const isReady = step === "ready"
  const isReview = step === "review"
  const hasTried = triedStep === step
  const issue = getStepIssue(step, answers, email)
  const hasAnswer =
    (step === "connect" && answers.sources.length > 0) ||
    (step === "invite" && answers.invites.length > 0)

  const advance = () => {
    setTriedStep(null)
    setEditing(null)
    goNext()
  }

  /** `current` is what was answered in this same press, if anything was. */
  const submit = (current = answers) => {
    if (isCreating || isReady) return
    const move = getMove({
      step,
      answers: current,
      editing,
      ownerEmail: email,
    })
    if (move.kind === "open") {
      setTriedStep(step)
      setEditing(move.question)
      return
    }
    if (move.kind === "close") {
      setTriedStep(null)
      setEditing(null)
      return
    }
    if (move.kind === "blocked") {
      setTriedStep(step)
      onBlocked()
      return
    }
    if (move.kind === "next") {
      advance()
      return
    }
    setCreating(true)
    timer.current = setTimeout(() => {
      setCreating(false)
      advance()
    }, CREATE_TIME)
  }

  return {
    sources,
    /** The question the review has open. */
    editing,
    setEditing,
    /** The question on screen, in the review as well. */
    question: isReview ? editing : step,
    hasTried,
    /** What to say under the question; the workspace says it by its fields. */
    problem: hasTried && step !== "workspace" ? issue : undefined,
    isCreating,
    isReady,
    isReview,
    canGoBack: step !== "use" && !isReady,
    canSkip: OPTIONAL_STEPS.includes(step) && !hasAnswer,
    hasPeek: PEEK_STEPS.includes(step),
    advance,
    submit,
    goBack: () => {
      // The workspace is on its way: there is nothing to change any more.
      if (!isCreating) goBack()
    },
  }
}
