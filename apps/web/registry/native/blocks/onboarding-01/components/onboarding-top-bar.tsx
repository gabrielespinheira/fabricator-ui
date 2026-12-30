import { GalleryVerticalEndIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { type OnboardingStep } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { Button } from "@/registry/native/ui/button"
import { Progress } from "@/registry/native/ui/progress"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** Where you are and the way out, and nothing else. */
export function OnboardingTopBar({
  step,
  position,
  onExit,
}: {
  step: OnboardingStep
  position: { index: number; count: number }
  onExit: () => void
}) {
  const isDone = step === "ready"
  return (
    <View className="h-14 shrink-0 flex-row items-center gap-(--density-16) px-(--density-16) md:px-(--density-gap-24)">
      {/* Your product's mark. Swap the icon for your logo. */}
      <View
        role="img"
        accessibilityLabel="Acme"
        className="size-(--density-32) shrink-0 items-center justify-center rounded-(--radius-control) bg-primary"
      >
        <TextStyle className="text-primary-foreground">
          <GalleryVerticalEndIcon />
        </TextStyle>
      </View>
      <View className="max-w-40 min-w-0 flex-1">
        <Progress
          value={isDone ? 100 : (position.index / (position.count + 1)) * 100}
          accessibilityLabel="Set up"
        />
      </View>
      <Text
        variant="sm"
        tone="muted"
        tabular
        accessibilityLiveRegion="polite"
        className="shrink-0"
      >
        {isDone ? "Done" : `${position.index} of ${position.count}`}
      </Text>
      {isDone ? null : (
        <Button
          variant="ghost"
          size="sm"
          className="relative start-3 ms-auto shrink-0"
          onPress={onExit}
        >
          Save and exit
        </Button>
      )}
    </View>
  )
}
