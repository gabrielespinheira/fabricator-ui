"use client"

import { DEFAULT_PROJECT_SETUP, getSkillSets } from "@fabricator-ui/setup"

import {
  BookOpenIcon,
  BotIcon,
  BoxIcon,
  LayersIcon,
  PaletteIcon,
  SparklesIcon,
} from "@/lib/site-icons"
import {
  Field,
  FieldContent,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { RadioGroup } from "@/styles/base-fabricator/ui/radio-group"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import {
  ASSISTANTS,
  isPackageSetup,
  type SetupChoices,
} from "@/app/(app)/(create)/lib/setup"

import { ASSISTANT_ICONS } from "./assistant-icons"
import {
  CardHint,
  CheckCard,
  ChoiceCard,
  StepFooter,
  StepSection,
} from "./step-parts"

type StepProps = {
  choices: SetupChoices
  onChange: (patch: Partial<SetupChoices>) => void
  onBack: () => void
  onNext: () => void
}

/** `React, Expo and Convex`. */
function listLabels(labels: string[]) {
  if (labels.length <= 1) return labels.join("")
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`
}

function SwitchRow({
  id,
  title,
  description,
  icon,
  checked,
  disabled = false,
  onCheckedChange,
}: {
  id: string
  title: string
  description: string
  icon?: React.ReactNode
  checked: boolean
  /** Off and dimmed, until there's an assistant to give it to. */
  disabled?: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <FieldLabel htmlFor={id}>
      <Field orientation="horizontal" data-disabled={disabled || undefined}>
        {icon ? (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted [&_svg]:size-4.5 [&>svg[fill=none][stroke=currentColor]]:size-(--density-icon-18) [&>svg[fill=none][stroke=currentColor]]:[stroke-width:var(--density-icon-stroke-18)]">
            {icon}
          </span>
        ) : null}
        <FieldContent>
          <span className="text-[13px] font-medium">{title}</span>
          <CardHint>{description}</CardHint>
        </FieldContent>
        <Switch
          id={id}
          checked={checked && !disabled}
          disabled={disabled}
          onCheckedChange={onCheckedChange}
        />
      </Field>
    </FieldLabel>
  )
}

export function ExtrasControls({
  choices,
  onChange,
  onBack,
  onNext,
}: StepProps) {
  const hasAssistants = choices.assistants.length > 0
  const isPackage = isPackageSetup(choices)
  const isExisting = choices.project === "existing"
  const stackLabels = getSkillSets({
    ...DEFAULT_PROJECT_SETUP,
    ...choices,
  }).map(({ label }) => label)

  return (
    <FieldGroup className="gap-8">
      {isPackage ? null : (
        <StepSection title="Components">
          <RadioGroup
            value={choices.components}
            onValueChange={(value) => {
              if (value === "starter" || value === "all") {
                onChange({ components: value })
              }
            }}
            className="grid gap-3 sm:grid-cols-2"
          >
            <ChoiceCard
              value="starter"
              title="Start small"
              description="Add components as you need them."
              icon={<BoxIcon />}
            />
            <ChoiceCard
              value="all"
              title="Everything"
              description="Copy every component in now."
              icon={<SparklesIcon />}
            />
          </RadioGroup>
        </StepSection>
      )}
      <StepSection title="AI assistants">
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {ASSISTANTS.map((assistant) => {
            const Icon = ASSISTANT_ICONS[assistant.value]
            return (
              <CheckCard
                key={assistant.value}
                title={assistant.label}
                icon={<Icon />}
                checked={choices.assistants.includes(assistant.value)}
                onCheckedChange={(checked) =>
                  onChange({
                    assistants: checked
                      ? [...choices.assistants, assistant.value]
                      : choices.assistants.filter(
                          (value) => value !== assistant.value
                        ),
                  })
                }
              />
            )
          })}
        </div>
        {/* Shown before any assistant is picked, so checking the first one
            moves nothing below. */}
        <div className="grid gap-3 sm:grid-cols-2">
          <SwitchRow
            id="skill"
            title="Fabricator UI skill"
            description="How to choose and compose components."
            icon={<BookOpenIcon />}
            checked={choices.skill}
            onCheckedChange={(skill) => onChange({ skill })}
            disabled={!hasAssistants}
          />
          <SwitchRow
            id="stack-skills"
            title="Skills for your stack"
            description={
              isExisting
                ? "Official skills for what your project uses."
                : `Official skills for ${listLabels(stackLabels)}.`
            }
            icon={<LayersIcon />}
            checked={choices.stackSkills}
            onCheckedChange={(stackSkills) => onChange({ stackSkills })}
            disabled={
              !hasAssistants || (!isExisting && stackLabels.length === 0)
            }
          />
        </div>
      </StepSection>

      {isExisting ? null : (
        <StepSection title="Project docs">
          <div className="grid gap-3 sm:grid-cols-2">
            <SwitchRow
              id="design-md"
              title="DESIGN.md"
              description="Layouts and component choices."
              icon={<PaletteIcon />}
              checked={choices.designMd}
              onCheckedChange={(designMd) => onChange({ designMd })}
            />
            <SwitchRow
              id="agents-md"
              title="AGENTS.md"
              description="Your stack and where code lives."
              icon={<BotIcon />}
              checked={choices.agentsMd}
              onCheckedChange={(agentsMd) => onChange({ agentsMd })}
            />
          </div>
        </StepSection>
      )}

      <StepFooter onBack={onBack} onNext={onNext} />
    </FieldGroup>
  )
}
