import { View } from "react-native"

import { getSizeNote } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-copy"
import {
  ONBOARDING_SIZES,
  ONBOARDING_USES,
  type OnboardingAnswers,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import {
  OnboardingLayoutChoice,
  OnboardingSizeSlider,
} from "@/registry/native/blocks/onboarding-01/components/onboarding-controls"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/registry/native/ui/field"
import { Text } from "@/registry/native/ui/text"

/** How many people, and how they like to see their work. */
export function OnboardingStepTeam({
  answers,
  onChange,
}: {
  answers: OnboardingAnswers
  onChange: (answers: OnboardingAnswers) => void
}) {
  const layouts = ONBOARDING_USES[answers.use ?? "projects"].layouts
  const size = ONBOARDING_SIZES[answers.size]

  return (
    <FieldGroup className="gap-(--density-gap-32)">
      <Field className="gap-(--density-12)">
        <View className="flex-row items-baseline justify-between gap-(--density-8)">
          <FieldTitle>People</FieldTitle>
          <Text tabular accessibilityLiveRegion="polite">
            {size?.label}
          </Text>
        </View>
        <OnboardingSizeSlider
          label="People"
          value={answers.size}
          max={ONBOARDING_SIZES.length - 1}
          valueText={size?.label ?? ""}
          onValueChange={(next) => onChange({ ...answers, size: next })}
        />
        <FieldDescription>{getSizeNote(answers.size)}</FieldDescription>
      </Field>
      <Field className="gap-(--density-12)">
        <FieldTitle>Show work as</FieldTitle>
        <OnboardingLayoutChoice
          label="Show work as"
          value={answers.layout}
          options={layouts}
          onValueChange={(layout) => onChange({ ...answers, layout })}
        />
        <FieldDescription>
          Anyone can switch it for themselves.
        </FieldDescription>
      </Field>
    </FieldGroup>
  )
}
