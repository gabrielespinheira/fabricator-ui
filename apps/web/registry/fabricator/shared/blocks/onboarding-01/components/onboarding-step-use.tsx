import { OnboardingChoiceCards } from "@/registry/bases/__base__/blocks/onboarding-01/components/onboarding-controls"
import { ONBOARDING_USE_CHOICES } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-copy"
import {
  isOnboardingUse,
  type OnboardingAnswers,
  type OnboardingUse,
  withUse,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import {
  FieldDescription,
  FieldTitle,
} from "@/registry/bases/__base__/ui/field"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const ICONS: Record<OnboardingUse, React.ReactNode> = {
  projects: (
    <IconPlaceholder
      lucide="SquareCheckIcon"
      tabler="IconSquareCheck"
      hugeicons="CheckmarkSquare02Icon"
      phosphor="CheckSquareIcon"
      remixicon="RiCheckboxLine"
    />
  ),
  customers: (
    <IconPlaceholder
      lucide="UsersIcon"
      tabler="IconUsers"
      hugeicons="UserGroupIcon"
      phosphor="UsersIcon"
      remixicon="RiGroupLine"
    />
  ),
  reports: (
    <IconPlaceholder
      lucide="ChartLineIcon"
      tabler="IconChartLine"
      hugeicons="Chart03Icon"
      phosphor="ChartLineIcon"
      remixicon="RiLineChartLine"
    />
  ),
}

/** What the workspace is for. It decides every step after this one. */
export function OnboardingStepUse({
  labelledBy,
  answers,
  onChange,
}: {
  labelledBy: string
  answers: OnboardingAnswers
  onChange: (answers: OnboardingAnswers) => void
}) {
  return (
    <OnboardingChoiceCards
      labelledBy={labelledBy}
      value={answers.use}
      onValueChange={(use) => {
        if (isOnboardingUse(use)) onChange(withUse(answers, use))
      }}
      options={ONBOARDING_USE_CHOICES.map((option, index) => ({
        value: option.value,
        content: (
          <span className="flex items-start gap-(--density-12)">
            <span className="mt-0.5 shrink-0 text-muted-foreground [&>svg]:size-(--density-icon-16) [&>svg]:[stroke-width:var(--density-icon-stroke-16)]">
              {ICONS[option.value]}
            </span>
            <span className="flex flex-1 flex-col gap-0.5">
              <FieldTitle>{option.title}</FieldTitle>
              <FieldDescription className="text-foreground/70">
                {option.consequence}
              </FieldDescription>
            </span>
            <Kbd className="pointer-coarse:hidden">{index + 1}</Kbd>
          </span>
        ),
      }))}
    />
  )
}
