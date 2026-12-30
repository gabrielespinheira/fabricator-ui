import * as React from "react"
import {
  ChartLineIcon,
  SquareCheckIcon,
  UsersIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { ONBOARDING_USE_CHOICES } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-copy"
import {
  isOnboardingUse,
  type OnboardingAnswers,
  type OnboardingUse,
  withUse,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { OnboardingChoiceCards } from "@/registry/native/blocks/onboarding-01/components/onboarding-controls"
import { FieldDescription, FieldTitle } from "@/registry/native/ui/field"
import { TextStyle } from "@/registry/native/ui/text"

export const ONBOARDING_USE_ICONS: Record<OnboardingUse, React.ComponentType> =
  {
    projects: SquareCheckIcon,
    customers: UsersIcon,
    reports: ChartLineIcon,
  }

/** What the workspace is for. It decides every step after this one. */
export function OnboardingStepUse({
  label,
  answers,
  onChange,
}: {
  label: string
  answers: OnboardingAnswers
  onChange: (answers: OnboardingAnswers) => void
}) {
  return (
    <OnboardingChoiceCards
      label={label}
      value={answers.use}
      onValueChange={(use) => {
        if (isOnboardingUse(use)) onChange(withUse(answers, use))
      }}
      options={ONBOARDING_USE_CHOICES.map(({ value, title, consequence }) => {
        const Icon = ONBOARDING_USE_ICONS[value]
        return {
          value,
          label: title,
          content: (
            <View className="flex-row items-start gap-(--density-12)">
              <TextStyle className="text-muted-foreground">
                <View className="mt-0.5 shrink-0">
                  <Icon />
                </View>
              </TextStyle>
              <View className="min-w-0 flex-1 gap-0.5">
                <FieldTitle>{title}</FieldTitle>
                <FieldDescription className="text-foreground/70">
                  {consequence}
                </FieldDescription>
              </View>
            </View>
          ),
        }
      })}
    />
  )
}
