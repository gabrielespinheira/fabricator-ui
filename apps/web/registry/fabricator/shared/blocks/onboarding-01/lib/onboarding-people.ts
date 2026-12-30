import {
  ONBOARDING_COLLEAGUES,
  ONBOARDING_OWNER,
  type OnboardingPerson,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"

/** Someone we know, or the first letter of an address. */
export function findOnboardingPerson(email: string): OnboardingPerson {
  return (
    [ONBOARDING_OWNER, ...ONBOARDING_COLLEAGUES].find(
      (person) => person.email === email
    ) ?? { name: email, email }
  )
}

export function getPersonInitials(name: string) {
  const words = name.split(/\s+/).slice(0, 2)
  return words.map((word) => word.charAt(0).toUpperCase()).join("")
}

/** A stable hue, so people without a photo differ from each other. */
export function getPersonHue(email: string) {
  return (
    Array.from(email).reduce(
      (sum, letter) => sum + letter.charCodeAt(0) * 7,
      0
    ) % 360
  )
}
