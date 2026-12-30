import { cn } from "cn"

import { getReadableColor } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { OnboardingFill } from "@/registry/native/blocks/onboarding-01/components/onboarding-motion"
import { Text } from "@/registry/native/ui/text"

/** The workspace's letter on the colour it picked. */
export function OnboardingMark({
  name,
  color,
  isSmall = false,
}: {
  name: string
  color: string
  /** Inside a field. */
  isSmall?: boolean
}) {
  return (
    <OnboardingFill
      aria-hidden
      color={color}
      className={cn(
        "shrink-0 items-center justify-center",
        isSmall
          ? "size-(--density-24) rounded-(--radius-inner)"
          : "size-(--density-28) rounded-(--radius-control)"
      )}
    >
      <Text
        variant={isSmall ? "sm" : "base"}
        weight="semibold"
        style={{ color: getReadableColor(color) }}
      >
        {name.charAt(0).toUpperCase()}
      </Text>
    </OnboardingFill>
  )
}
