import {
  ONBOARDING_SIZES,
  type OnboardingAnswers,
  type OnboardingQuestion,
  type OnboardingStep,
  type OnboardingUse,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"

// What each step says, and which steps can be skipped or show a glimpse of the
// workspace. Pure, so the website and the native app say the same.

/** Phones have room for a glimpse of the workspace on the short steps. */
export const PEEK_STEPS: OnboardingStep[] = [
  "use",
  "team",
  "workspace",
  "ready",
]
export const OPTIONAL_STEPS: OnboardingStep[] = ["connect", "invite"]

export const ONBOARDING_USE_CHOICES: {
  value: OnboardingUse
  title: string
  consequence: string
}[] = [
  {
    value: "projects",
    title: "Plan and ship work",
    consequence: "Starts with projects, owners and dates.",
  },
  {
    value: "customers",
    title: "Look after customers",
    consequence: "Starts with a pipeline and owners.",
  },
  {
    value: "reports",
    title: "Follow the numbers",
    consequence: "Starts with charts that update every hour.",
  },
]

export function getContinueLabel({
  isReview,
  editing,
}: {
  isReview: boolean
  editing: OnboardingQuestion | null
}) {
  if (!isReview) return "Continue"
  return editing ? "Done" : "Create workspace"
}

export function getStepCopy(step: OnboardingStep, answers: OnboardingAnswers) {
  const name = answers.name.trim() || "The workspace"
  const invited = answers.size > 0 ? answers.invites.length : 0
  const copy = {
    use: {
      title: "What will you run here first?",
      lead: "The rest can join later.",
    },
    team: {
      title: "How does your team work?",
      lead: "We guessed from acme.com.",
    },
    workspace: {
      title: "Make it yours",
      lead: "What people see when they sign in.",
    },
    connect: {
      title: "Bring your work along",
      lead: "It stays where it is and shows up here too.",
    },
    invite: {
      title: "Who else is in?",
      lead: "They join with the same view as you.",
    },
    review: {
      title: "Ready to create it?",
      lead:
        invited > 0
          ? `This sends ${invited} ${invited === 1 ? "invitation" : "invitations"} from ada@acme.com.`
          : "Nothing is sent to anyone.",
    },
    ready: {
      title: `${name} is ready`,
      lead:
        invited > 0
          ? `${invited} ${invited === 1 ? "invitation is" : "invitations are"} on the way.`
          : "It's just you for now.",
    },
  } satisfies Record<OnboardingStep, { title: string; lead: string }>
  return copy[step]
}

/** What a team of this size starts with. */
export function getSizeNote(size: number) {
  const teams = ONBOARDING_SIZES[size]?.teams ?? 0
  if (teams === 0) return "Just your own work, with nothing to set up."
  if (teams === 1) return "One team that sees everything."
  return `Starts with ${teams} teams. Each has its own page.`
}
