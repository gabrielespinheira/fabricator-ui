import * as React from "react"
import { View } from "react-native"

import { ONBOARDING_SOURCE_MARKS } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  getReviewRows,
  type OnboardingAnswers,
  type OnboardingQuestion,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { findOnboardingPerson } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-people"
import { OnboardingAvatarStack } from "@/registry/native/blocks/onboarding-01/components/onboarding-avatar"
import { OnboardingMark } from "@/registry/native/blocks/onboarding-01/components/onboarding-mark"
import { OnboardingArrival } from "@/registry/native/blocks/onboarding-01/components/onboarding-motion"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

/** The answer as the thing it is: the mark, the sources, the people. */
function ReviewMedia({
  step,
  answers,
}: {
  step: OnboardingQuestion
  answers: OnboardingAnswers
}) {
  if (step === "workspace") {
    return <OnboardingMark name={answers.name || "A"} color={answers.color} />
  }
  if (step === "connect") {
    return (
      <View aria-hidden className="shrink-0 flex-row gap-(--density-8)">
        {answers.sources.map((source) => {
          const Mark = ONBOARDING_SOURCE_MARKS[source]
          return Mark ? <Mark key={source} size={18} color="brand" /> : null
        })}
      </View>
    )
  }
  if (step === "invite") {
    return (
      <OnboardingAvatarStack
        people={answers.invites.slice(0, 5).map(findOnboardingPerson)}
        ringClassName="border-surface-0"
      />
    )
  }
  return null
}

/** Every answer on one line, each opening in place to change it. */
export function OnboardingStepReview({
  answers,
  editing,
  onEditingChange,
  renderQuestion,
}: {
  answers: OnboardingAnswers
  editing: OnboardingQuestion | null
  onEditingChange: (step: OnboardingQuestion | null) => void
  renderQuestion: (step: OnboardingQuestion, label: string) => React.ReactNode
}) {
  return (
    <View role="list" className="gap-(--density-4)">
      {getReviewRows(answers).map((row) => {
        const isOpen = editing === row.step
        return (
          <View key={row.step}>
            <View className="flex-row items-center gap-(--density-12) py-(--density-8)">
              <View className="min-w-0 flex-1 gap-0.5">
                <Text variant="sm" tone="muted">
                  {row.label}
                </Text>
                <Text>{row.value}</Text>
              </View>
              <ReviewMedia step={row.step} answers={answers} />
              <Button
                variant="ghost"
                size="sm"
                className="relative start-3"
                aria-expanded={isOpen}
                accessibilityLabel={`${isOpen ? "Close" : "Change"} ${row.label.toLowerCase()}`}
                onPress={() => onEditingChange(isOpen ? null : row.step)}
              >
                {isOpen ? "Close" : "Change"}
              </Button>
            </View>
            {isOpen ? (
              <OnboardingArrival className="pt-(--density-8) pb-(--density-gap-20)">
                {renderQuestion(row.step, row.label)}
              </OnboardingArrival>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
