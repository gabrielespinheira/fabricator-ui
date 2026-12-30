"use client"

import Link from "next/link"
import { ConvexIcon, SupabaseIcon } from "@fabricator-ui/icons/brands"
import { DEFAULT_PROJECT_SETUP, getSkillSets } from "@fabricator-ui/setup"

import {
  BookOpenIcon,
  BotIcon,
  BoxIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ChartColumnIcon,
  CodeXmlIcon,
  Columns3Icon,
  CreditCardIcon,
  FrameIcon,
  GlobeIcon,
  HashIcon,
  HeartIcon,
  HighlighterIcon,
  LayersIcon,
  LayoutGridIcon,
  ListChecksIcon,
  LockOpenIcon,
  type LucideIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareIcon,
  NetworkIcon,
  PaletteIcon,
  PencilIcon,
  PlayIcon,
  RocketIcon,
  SettingsIcon,
  SparklesIcon,
  SquareCodeIcon,
  UsersIcon,
  WandSparklesIcon,
  WorkflowIcon,
} from "@/lib/site-icons"
import { cn } from "@/lib/utils"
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
  AUTH_VALUES,
  type AuthProviderName,
  type BlockName,
  BLOCKS,
  canHaveBlocks,
  canHaveSignIn,
  getSignIns,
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
  isPackage: boolean
  onChange: (patch: Partial<SetupChoices>) => void
  onBack: () => void
  onNext: () => void
}

const AUTH_ICONS: Record<AuthProviderName, React.ReactNode> = {
  convex: <ConvexIcon />,
  supabase: <SupabaseIcon />,
}

const BLOCK_ICONS: Record<BlockName, LucideIcon> = {
  "finance-01": ChartColumnIcon,
  "copilot-01": ListChecksIcon,
  "board-01": LayoutGridIcon,
  "boards-01": Columns3Icon,
  "calendar-app-01": CalendarDaysIcon,
  "resource-timeline-01": CalendarClockIcon,
  "automation-01": WorkflowIcon,
  "mail-01": MailIcon,
  "messenger-01": MessageCircleIcon,
  "team-chat-01": HashIcon,
  "social-01": HeartIcon,
  "video-01": PlayIcon,
  "assistant-01": MessageSquareIcon,
  "agent-01": CodeXmlIcon,
  "ide-01": SquareCodeIcon,
  "studio-01": WandSparklesIcon,
  "settings-01": SettingsIcon,
  "members-01": UsersIcon,
  "billing-01": CreditCardIcon,
  "onboarding-01": RocketIcon,
  "diagram-01": NetworkIcon,
  "whiteboard-01": PencilIcon,
  "sketch-01": HighlighterIcon,
  "wireframe-01": FrameIcon,
  "browser-01": GlobeIcon,
}

/** Sign-in pages wired to the backend chosen in the Project step. */
function SignIn({
  choices,
  onChange,
}: Pick<StepProps, "choices" | "onChange">) {
  const isAvailable = canHaveSignIn(choices)
  const signIns = getSignIns(choices)
  return (
    <StepSection
      title={isAvailable ? "Sign-in" : "Sign-in: not for Astro or Laravel yet"}
    >
      <RadioGroup
        value={isAvailable ? choices.auth : "none"}
        onValueChange={(value) => {
          const auth = AUTH_VALUES.find((candidate) => candidate === value)
          if (auth) onChange({ auth })
        }}
        className={cn(
          "grid gap-3",
          signIns.length > 1 ? "md:grid-cols-3" : "sm:grid-cols-2"
        )}
      >
        <ChoiceCard
          value="none"
          title="None"
          description={
            signIns.length > 0 || !isAvailable
              ? "Add it later with one command."
              : "Needs Convex or Supabase, chosen in Project."
          }
          icon={<LockOpenIcon />}
          disabled={!isAvailable}
        />
        {signIns.map((provider) => (
          <ChoiceCard
            key={provider.value}
            value={provider.value}
            title={provider.label}
            description={provider.description}
            icon={AUTH_ICONS[provider.value]}
            disabled={!isAvailable}
          />
        ))}
      </RadioGroup>
    </StepSection>
  )
}

/** The registry's blocks, each a page of the web app and of the Expo one. */
function Pages({ choices, onChange }: Pick<StepProps, "choices" | "onChange">) {
  const isAvailable = canHaveBlocks(choices)
  return (
    <StepSection title={isAvailable ? "Pages" : "Pages: not for Laravel yet"}>
      <div className="grid grid-cols-2 gap-3 max-sm:**:data-card-icon:hidden md:grid-cols-3">
        {BLOCKS.map(({ value, label }) => {
          const Icon = BLOCK_ICONS[value]
          return (
            <CheckCard
              key={value}
              title={label}
              icon={<Icon />}
              checked={isAvailable && choices.blocks.includes(value)}
              disabled={!isAvailable}
              onCheckedChange={(checked) =>
                onChange({
                  blocks: checked
                    ? [...choices.blocks, value]
                    : choices.blocks.filter((block) => block !== value),
                })
              }
            />
          )
        })}
      </div>
      <Link
        href="/blocks"
        target="_blank"
        className="w-fit text-[13px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        See every block
      </Link>
    </StepSection>
  )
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
  isPackage,
  onChange,
  onBack,
  onNext,
}: StepProps) {
  const hasAssistants = choices.assistants.length > 0
  const isExisting = choices.project === "existing"
  const stackLabels = getSkillSets({
    ...DEFAULT_PROJECT_SETUP,
    ...choices,
  }).map(({ label }) => label)

  return (
    <FieldGroup className="gap-8">
      <SignIn choices={choices} onChange={onChange} />
      <Pages choices={choices} onChange={onChange} />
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
