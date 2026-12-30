import { cn } from "cn"
import { View } from "react-native"

import { type OnboardingPerson } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  getPersonHue,
  getPersonInitials,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-people"
import { oklchToHex } from "@/registry/fabricator/surface-tint"
import { OnboardingArrival } from "@/registry/native/blocks/onboarding-01/components/onboarding-motion"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/native/ui/avatar"
import { Text } from "@/registry/native/ui/text"

export function OnboardingAvatar({
  person,
  size = "sm",
}: {
  person: OnboardingPerson
  size?: "sm" | "default"
}) {
  const hue = getPersonHue(person.email)
  return (
    <Avatar size={size}>
      {person.photo ? <AvatarImage src={person.photo} alt="" /> : null}
      <AvatarFallback style={{ backgroundColor: oklchToHex(0.88, 0.06, hue) }}>
        <Text style={{ color: oklchToHex(0.36, 0.09, hue) }}>
          {getPersonInitials(person.name)}
        </Text>
      </AvatarFallback>
    </Avatar>
  )
}

/** Faces over each other, each ringed in the colour of what is behind them. */
export function OnboardingAvatarStack({
  people,
  ringClassName,
}: {
  people: OnboardingPerson[]
  ringClassName: string
}) {
  return (
    <View aria-hidden className="shrink-0 flex-row items-center">
      {people.map((person, index) => (
        <OnboardingArrival
          key={person.email}
          className={cn(
            "rounded-full border-2",
            index > 0 && "-ms-2.5",
            ringClassName
          )}
        >
          <OnboardingAvatar person={person} />
        </OnboardingArrival>
      ))}
    </View>
  )
}
