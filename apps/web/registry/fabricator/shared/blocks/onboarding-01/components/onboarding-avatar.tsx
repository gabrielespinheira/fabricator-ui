import { type OnboardingPerson } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  getPersonHue,
  getPersonInitials,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-people"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/bases/__base__/ui/avatar"

export function OnboardingAvatar({
  person,
  size = "sm",
  className,
}: {
  person: OnboardingPerson
  size?: "sm" | "default"
  className?: string
}) {
  const hue = getPersonHue(person.email)
  return (
    <Avatar size={size} className={className}>
      {person.photo && <AvatarImage src={person.photo} alt="" />}
      <AvatarFallback
        style={{
          background: `oklch(0.88 0.06 ${hue})`,
          color: `oklch(0.36 0.09 ${hue})`,
        }}
      >
        {getPersonInitials(person.name)}
      </AvatarFallback>
    </Avatar>
  )
}
