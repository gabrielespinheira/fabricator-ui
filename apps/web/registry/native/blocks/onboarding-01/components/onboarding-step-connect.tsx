import { View } from "react-native"

import { type OnboardingSourceState } from "@/registry/bases/__base__/blocks/onboarding-01/hooks/use-onboarding-sources"
import { ONBOARDING_SOURCE_MARKS } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  ONBOARDING_USES,
  type OnboardingAnswers,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { OnboardingSwitchCard } from "@/registry/native/blocks/onboarding-01/components/onboarding-controls"
import { Button } from "@/registry/native/ui/button"
import {
  FieldDescription,
  FieldError,
  FieldTitle,
} from "@/registry/native/ui/field"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

function getDetail(state: OnboardingSourceState, detail: string) {
  if (state === "connecting") return "Connecting…"
  return state === "connected" ? `Connected. ${detail}` : detail
}

/** Where the work already is. Each one connects, or says why it couldn't. */
export function OnboardingStepConnect({
  answers,
  getState,
  onToggle,
}: {
  answers: OnboardingAnswers
  getState: (id: string) => OnboardingSourceState
  onToggle: (id: string) => void
}) {
  const { sources } = ONBOARDING_USES[answers.use ?? "projects"]

  return (
    <View role="list" className="gap-(--density-12)">
      {sources.map((source) => {
        const state = getState(source.id)
        const Mark = ONBOARDING_SOURCE_MARKS[source.id]
        return (
          <View key={source.id} className="gap-(--density-6)">
            <OnboardingSwitchCard
              label={source.name}
              checked={state === "connected" || state === "connecting"}
              isBusy={state === "connecting"}
              onCheckedChange={() => onToggle(source.id)}
            >
              <View className="flex-row items-center gap-(--density-12)">
                <View
                  aria-hidden
                  className="size-(--density-32) shrink-0 items-center justify-center"
                >
                  {state === "connecting" ? (
                    <Spinner />
                  ) : Mark ? (
                    <Mark size={20} color="brand" />
                  ) : null}
                </View>
                <View className="min-w-0 flex-1 gap-0.5">
                  <FieldTitle>{source.name}</FieldTitle>
                  <FieldDescription
                    accessibilityLiveRegion="polite"
                    className="text-foreground/70"
                  >
                    {getDetail(state, source.detail)}
                  </FieldDescription>
                </View>
              </View>
            </OnboardingSwitchCard>
            {state === "failed" ? (
              <FieldError className="flex-row items-center justify-between gap-(--density-8) ps-(--density-12)">
                <Text className="min-w-0 flex-1">
                  {source.name} didn&apos;t answer. Nothing was shared.
                </Text>
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => onToggle(source.id)}
                >
                  Try again
                </Button>
              </FieldError>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
