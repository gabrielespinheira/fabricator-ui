import {
  ArrowRightIcon,
  CircleCheckIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  getReadyAction,
  getReviewRows,
  type OnboardingAnswers,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { Button } from "@/registry/native/ui/button"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** The end: what exists now, and the one thing to do next. */
export function OnboardingStepReady({
  answers,
  onStart,
}: {
  answers: OnboardingAnswers
  onStart: () => void
}) {
  const action = getReadyAction(answers)
  return (
    <View className="gap-(--density-gap-24)">
      <View role="list" className="gap-(--density-12)">
        {getReviewRows(answers).map((row) => (
          <View
            key={row.step}
            className="flex-row items-start gap-(--density-10)"
          >
            <TextStyle className="text-success-mark">
              <View aria-hidden className="mt-0.5 shrink-0">
                <CircleCheckIcon />
              </View>
            </TextStyle>
            <View className="min-w-0 flex-1">
              <Text>{row.label}</Text>
              <Text variant="sm" tone="muted">
                {row.value}
              </Text>
            </View>
          </View>
        ))}
      </View>
      <View className="gap-(--density-8)">
        <Button className="w-full" onPress={onStart}>
          {action.label}
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Text variant="sm" tone="muted" className="text-center">
          {action.detail}
        </Text>
      </View>
    </View>
  )
}
