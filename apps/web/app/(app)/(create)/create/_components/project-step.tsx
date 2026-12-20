"use client"

import * as React from "react"
import Link from "next/link"
import {
  BiomeIcon,
  BunIcon,
  ConvexIcon,
  ElectronIcon,
  HonoIcon,
  ReactIcon,
  SupabaseIcon,
  TauriIcon,
  TurborepoIcon,
  ViteIcon,
} from "@fabricator-ui/icons/brands"
import { hasTauriMobile, MOBILE_RUNTIMES } from "@fabricator-ui/setup"

import {
  CodeIcon,
  DatabaseIcon,
  GitBranchIcon,
  GlobeIcon,
  MonitorIcon,
  RocketIcon,
  SmartphoneIcon,
} from "@/lib/site-icons"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/styles/base-fabricator/ui/field"
import { Input } from "@/styles/base-fabricator/ui/input"
import { RadioGroup } from "@/styles/base-fabricator/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/styles/base-fabricator/ui/select"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import {
  type Backend,
  BACKENDS,
  DEFAULT_PROJECT_NAME,
  FRAMEWORKS,
  getShellProject,
  isNativeFramework,
  MONOREPO_FRAMEWORKS,
  type Runner,
  RUNNERS,
  type SetupChoices,
  STARTING_POINTS,
  type Tooling,
  TOOLINGS,
} from "@/app/(app)/(create)/lib/setup"

import { FRAMEWORK_ICONS } from "./framework-icons"
import {
  CardIcon,
  ChoiceCard,
  ChoiceTile,
  StepFooter,
  StepSection,
} from "./step-parts"

type StepProps = {
  choices: SetupChoices
  enableTauriMobile: boolean
  packageError: string | null
  onChange: (patch: Partial<SetupChoices>) => void
  /** Leaving Desktop clears what only a window can use. */
  onDesktopRemoved: () => void
  onNext: () => void
}

type AppOption<T extends string> = {
  value: T
  label: string
  icon: React.ReactNode
}

function pick<T extends string>(values: readonly T[], value: unknown) {
  return values.find((candidate) => candidate === value)
}

const WEB_FRAMEWORKS = FRAMEWORKS.filter(({ value }) =>
  MONOREPO_FRAMEWORKS.includes(value)
).map(({ value, label }) => {
  const Icon = FRAMEWORK_ICONS[value]
  return { value, label, icon: <Icon /> }
})
const WEB_FRAMEWORK_VALUES = WEB_FRAMEWORKS.map(({ value }) => value)

const MOBILE_FRAMEWORKS = MOBILE_RUNTIMES.map((runtime) => ({
  ...runtime,
  icon: runtime.value === "expo" ? <ReactIcon /> : <TauriIcon />,
}))

const DESKTOP_RUNTIMES = [
  { value: "electron", label: "Electron", icon: <ElectronIcon /> },
  { value: "tauri", label: "Tauri", icon: <TauriIcon /> },
] as const
const DESKTOP_RUNTIME_VALUES = DESKTOP_RUNTIMES.map(({ value }) => value)

const TOOLING_VALUES = TOOLINGS.map(({ value }) => value)

// Fabricator Icons has no ESLint or Prettier logo.
const TOOLING_ICONS: Record<Tooling, React.ReactNode> = {
  bun: <BunIcon />,
  "eslint-prettier": <CodeIcon />,
  biome: <BiomeIcon />,
  "vite-plus": <ViteIcon />,
}

const RUNNER_VALUES = RUNNERS.map(({ value }) => value)

const RUNNER_ICONS: Record<Runner, React.ReactNode> = {
  bun: <BunIcon />,
  turborepo: <TurborepoIcon />,
  "vite-plus": <ViteIcon />,
}

type BackendService = Exclude<Backend, "none">

const BACKEND_OPTIONS = BACKENDS.map(({ value, label }) => ({
  value,
  label,
  icon: {
    convex: <ConvexIcon />,
    supabase: <SupabaseIcon />,
    hono: <HonoIcon />,
  }[value],
}))

/** One backend in packages/backend, which every app reaches. */
function ProjectBackend({
  choices,
  onChange,
}: Pick<StepProps, "choices" | "onChange">) {
  const isOn = choices.backend !== "none"
  // Switching off keeps the last pick in the dropdown for switching back on.
  const [lastBackend, setLastBackend] = React.useState<BackendService>(
    choices.backend === "none" ? BACKEND_OPTIONS[0].value : choices.backend
  )
  const backend = choices.backend === "none" ? lastBackend : choices.backend

  return (
    <AppRow
      title="Backend"
      icon={<DatabaseIcon />}
      isOn={isOn}
      isLocked={false}
      onToggle={(next) => onChange({ backend: next ? backend : "none" })}
      options={BACKEND_OPTIONS}
      value={backend}
      isPickerEnabled={isOn}
      pickerLabel="Backend service"
      onValueChange={(next) => {
        setLastBackend(next)
        onChange({ backend: next })
      }}
    />
  )
}

/** A labelled group of answers inside a step's section. */
function ChoiceGroupLabel({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="text-[13px] font-medium">
      {children}
    </p>
  )
}

/** The task runner, where there's a web app's tasks to run, then the linter. */
function ProjectTooling({
  choices,
  onChange,
}: Pick<StepProps, "choices" | "onChange">) {
  const { hasWeb, hasDesktop } = getShellProject(choices)
  const hasTasks = hasWeb || hasDesktop || hasTauriMobile(choices)

  return (
    <div className="flex flex-col gap-5">
      {/* Kept with nothing to run, so the choices below stay put. */}
      <div className="flex flex-col gap-2.5">
        <ChoiceGroupLabel id="runner-label">
          {hasTasks ? "Task runner" : "Task runner: for web and desktop apps"}
        </ChoiceGroupLabel>
        <RadioGroup
          aria-labelledby="runner-label"
          value={choices.runner}
          onValueChange={(value) => {
            const runner = pick(RUNNER_VALUES, value)
            if (runner) onChange({ runner })
          }}
          className="grid gap-3 sm:grid-cols-3"
        >
          {RUNNERS.map((runner) => (
            <ChoiceTile
              key={runner.value}
              value={runner.value}
              title={runner.label}
              description={runner.description}
              icon={RUNNER_ICONS[runner.value]}
              disabled={!hasTasks}
            />
          ))}
        </RadioGroup>
      </div>
      <div className="flex flex-col gap-2.5">
        <ChoiceGroupLabel id="tooling-label">
          Linting and formatting
        </ChoiceGroupLabel>
        <RadioGroup
          aria-labelledby="tooling-label"
          value={choices.tooling}
          onValueChange={(value) => {
            const tooling = pick(TOOLING_VALUES, value)
            if (tooling) onChange({ tooling })
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          {TOOLINGS.map((tooling) => (
            <ChoiceTile
              key={tooling.value}
              value={tooling.value}
              title={tooling.label}
              description={tooling.description}
              icon={TOOLING_ICONS[tooling.value]}
            />
          ))}
        </RadioGroup>
      </div>
    </div>
  )
}

/** An app the project can have: a switch, and the framework it's built with. */
function AppRow<T extends string>({
  title,
  icon,
  isOn,
  isLocked,
  onToggle,
  options,
  value,
  isPickerEnabled,
  onValueChange,
  pickerLabel,
}: {
  title: string
  icon: React.ReactNode
  isOn: boolean
  /** The last app on can't go, since a project needs one. */
  isLocked: boolean
  onToggle: (isOn: boolean) => void
  options: readonly AppOption<T>[]
  value: T
  isPickerEnabled: boolean
  onValueChange: (value: T) => void
  /** Names the dropdown when it picks something other than a framework. */
  pickerLabel?: string
}) {
  const id = React.useId()
  const current = options.find((option) => option.value === value)

  return (
    <div className="flex items-center gap-2.5 rounded-lg p-3 ring-1 ring-border transition-[background-color,box-shadow] duration-feedback ease-feedback has-[[data-slot=switch]:focus-visible]:ring-ring has-[[data-slot=switch][data-checked]]:bg-active has-[[data-slot=switch][data-checked]]:ring-foreground/20 has-[label:hover]:not-has-[[data-slot=switch][data-checked]]:bg-hover">
      <label
        htmlFor={id}
        className="flex shrink-0 cursor-pointer items-center gap-2.5"
      >
        <CardIcon>{icon}</CardIcon>
        {/* One width for every name, so the dropdowns line up. */}
        <span className="w-14 text-[13px] leading-snug font-medium">
          {title}
        </span>
      </label>
      <Select
        items={options.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        value={value}
        disabled={!isPickerEnabled}
        onValueChange={(next) => {
          const option = options.find((candidate) => candidate.value === next)
          if (option) onValueChange(option.value)
        }}
      >
        <SelectTrigger
          aria-label={pickerLabel ?? `${title} framework`}
          className="min-w-0 flex-1"
        >
          <SelectValue>
            {() => (
              <>
                {current?.icon}
                {current?.label}
              </>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.icon}
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <Switch
        id={id}
        checked={isOn}
        disabled={isLocked}
        onCheckedChange={onToggle}
      />
    </div>
  )
}

type AppsProps = Pick<
  StepProps,
  "choices" | "onChange" | "onDesktopRemoved" | "enableTauriMobile"
>

/** Any mix of web, mobile and desktop, as long as there's one. */
function ProjectApps({
  choices,
  enableTauriMobile,
  onChange,
  onDesktopRemoved,
}: AppsProps) {
  const { hasWeb, hasMobile, hasDesktop } = getShellProject(choices)
  const [wantsTauri, setWantsTauri] = React.useState(false)
  const isTauri = hasTauriMobile(choices)
  const isOnlyApp = [hasWeb, hasMobile, hasDesktop].filter(Boolean).length === 1
  // Old links can name the Expo template, which the mobile app now stands for.
  const framework = isNativeFramework(choices.framework)
    ? "next"
    : choices.framework
  const needsVite =
    enableTauriMobile &&
    hasMobile &&
    framework !== "vite" &&
    (wantsTauri || isTauri)
  const webOptions =
    isTauri && framework === "vite"
      ? WEB_FRAMEWORKS.filter(({ value }) => value === "vite")
      : WEB_FRAMEWORKS
  const desktop = choices.desktop === "none" ? "electron" : choices.desktop
  const setApps = (patch: Partial<SetupChoices>) =>
    onChange({ web: hasWeb, mobile: hasMobile, framework, ...patch })
  const backend = BACKENDS.find(({ value }) => value === choices.backend)
  const notes = [
    backend?.needsDocker
      ? `${backend.label} runs in Docker: install it before you start the project.`
      : null,
    isTauri
      ? "Tauri mobile loads the Vite app in apps/web."
      : !hasWeb && hasDesktop
        ? "The desktop window uses apps/web for its UI."
        : null,
  ].filter((note) => note !== null)

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        <AppRow
          title="Web"
          icon={<GlobeIcon />}
          isOn={hasWeb}
          isLocked={hasWeb && isOnlyApp}
          onToggle={(web) => setApps({ web })}
          options={webOptions}
          value={pick(WEB_FRAMEWORK_VALUES, framework) ?? "next"}
          // A desktop window renders the web app, so it needs a framework too.
          isPickerEnabled={hasWeb || hasDesktop || isTauri}
          onValueChange={(next) => {
            if (wantsTauri && next === "vite") {
              setWantsTauri(false)
              setApps({ framework: next, mobileRuntime: "tauri" })
              return
            }
            setApps({ framework: next })
          }}
        />
        <AppRow
          title="Mobile"
          icon={<SmartphoneIcon />}
          isOn={hasMobile}
          isLocked={hasMobile && isOnlyApp}
          onToggle={(mobile) => {
            setWantsTauri(false)
            setApps({ mobile })
          }}
          options={
            enableTauriMobile || isTauri
              ? MOBILE_FRAMEWORKS
              : MOBILE_FRAMEWORKS.filter(({ value }) => value === "expo")
          }
          value={choices.mobileRuntime}
          isPickerEnabled={hasMobile}
          onValueChange={(mobileRuntime) => {
            if (mobileRuntime === "tauri" && !enableTauriMobile) return
            if (mobileRuntime === "tauri" && framework !== "vite") {
              setWantsTauri(true)
              return
            }
            setWantsTauri(false)
            setApps({ mobileRuntime })
          }}
        />
        <AppRow
          title="Desktop"
          icon={<MonitorIcon />}
          isOn={hasDesktop}
          isLocked={hasDesktop && isOnlyApp}
          onToggle={(isOn) => {
            if (!isOn) onDesktopRemoved()
            setApps({ desktop: isOn ? desktop : "none" })
          }}
          options={DESKTOP_RUNTIMES}
          value={desktop}
          isPickerEnabled={hasDesktop}
          onValueChange={(next) => {
            const runtime = pick(DESKTOP_RUNTIME_VALUES, next)
            if (runtime) onChange({ desktop: runtime })
          }}
        />
        <ProjectBackend choices={choices} onChange={onChange} />
      </div>
      {needsVite ? (
        <div className="flex flex-col items-start gap-2">
          <FieldDescription role="status">
            Tauri mobile uses a React + Vite renderer.
          </FieldDescription>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setWantsTauri(false)
                setApps({ mobileRuntime: "tauri", framework: "vite" })
              }}
            >
              Switch renderer to Vite
            </Button>
            {wantsTauri && !isTauri ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setWantsTauri(false)}
              >
                Keep React Native
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
      {/* One line that's always there, so a note never pushes the steps
          below: the backend's home until a choice needs a warning. */}
      <FieldDescription aria-live="polite" className="min-h-[2lh] md:min-h-lh">
        {notes.length > 0
          ? notes.join(" ")
          : "A backend goes in packages/backend, and each app's home page shows that it answers."}
      </FieldDescription>
    </div>
  )
}

export function ProjectControls({
  choices,
  enableTauriMobile,
  packageError,
  onChange,
  onDesktopRemoved,
  onNext,
}: StepProps) {
  const isExisting = choices.project === "existing"
  const { hasDesktop } = getShellProject(choices)
  const distribution = (
    <StepSection
      title="Install components"
      // Always a line, so an error replacing it moves nothing below.
      description={
        <span className="block min-h-[2lh] md:min-h-lh">
          {packageError
            ? `${packageError} Components are copied in.`
            : "One dependency, or every component's code in your project."}
        </span>
      }
    >
      <RadioGroup
        value={
          choices.distribution === "package" && !packageError
            ? "package"
            : "source"
        }
        onValueChange={(value) => {
          if (value === "source" || (value === "package" && !packageError))
            onChange({ distribution: value })
        }}
        className="grid gap-3 sm:grid-cols-2"
      >
        <ChoiceCard
          value="package"
          title="Install as a package"
          description="One dependency to import and update. Eject a component when you need to change its code."
          disabled={Boolean(packageError)}
          example={'import { Button }\n  from "@fab-js/react/button"'}
        />
        <ChoiceCard
          value="source"
          title="Copy into project"
          description="Every component's code in your project, to edit."
          example={"components/ui/\n  button.tsx"}
        />
      </RadioGroup>
      <Link
        href="/docs/installation/install-methods"
        className="w-fit text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Compare install methods
      </Link>
    </StepSection>
  )

  const changeProject = (project: SetupChoices["project"]) => {
    if (project === "monorepo") {
      onChange({
        project,
        ...(MONOREPO_FRAMEWORKS.includes(choices.framework)
          ? {}
          : { framework: "next" }),
      })
      return
    }
    // The CLI finds an existing project's apps, so the page drops its own.
    if (hasDesktop) onDesktopRemoved()
    onChange({ project, web: true, mobile: false, desktop: "none" })
  }

  return (
    <FieldGroup className="gap-8">
      <StepSection title="Where are you starting?">
        <RadioGroup
          value={choices.project}
          onValueChange={(value) => {
            const project = pick(STARTING_POINTS, value)
            if (project) changeProject(project)
          }}
          className="grid grid-cols-2 gap-3"
        >
          <ChoiceTile
            value="monorepo"
            title="New"
            description="Every app in one monorepo."
            icon={<RocketIcon />}
          />
          <ChoiceTile
            value="existing"
            title="Existing"
            description="Add to an app you have."
            icon={<GitBranchIcon />}
          />
        </RadioGroup>
      </StepSection>

      {isExisting ? distribution : null}
      {isExisting ? (
        <div className="flex flex-col gap-2 text-[13px] leading-relaxed text-muted-foreground">
          <p>
            {choices.distribution === "package"
              ? "The CLI installs the package in Next.js App Router, Vite React and Expo apps, and keeps a project that already copies components in as it is. In a monorepo, run it from the app’s folder."
              : "The CLI finds your framework on its own, and each app in a monorepo. It works with Next.js, Vite, TanStack Start, React Router, Astro and Laravel apps that use React 19 and Tailwind CSS v4, and with Expo apps."}
          </p>
          {enableTauriMobile ? (
            <Link
              href="/docs/installation/vite#tauri-mobile"
              className="w-fit underline underline-offset-4"
            >
              Add a Tauri mobile host to an existing Vite monorepo
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          {/* One column of the grids below wide. */}
          <Field className="md:max-w-[calc(50%-var(--spacing)*1.5)]">
            <FieldLabel htmlFor="project-name">Project name</FieldLabel>
            <Input
              id="project-name"
              value={choices.name}
              placeholder={DEFAULT_PROJECT_NAME}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) =>
                onChange({ name: event.target.value.replace(/\s/g, "-") })
              }
            />
            <FieldDescription>
              The folder your project is created in.
            </FieldDescription>
          </Field>

          <StepSection
            title="Apps and backend"
            description="Turn on each app and choose its framework."
          >
            <ProjectApps
              choices={choices}
              enableTauriMobile={enableTauriMobile}
              onChange={onChange}
              onDesktopRemoved={onDesktopRemoved}
            />
          </StepSection>

          {distribution}

          <StepSection
            title="Tooling"
            description="What runs the monorepo's tasks, and what lints and formats every app."
          >
            <ProjectTooling choices={choices} onChange={onChange} />
          </StepSection>
        </>
      )}

      <StepFooter onNext={onNext} nextLabel="Next: your look" />
    </FieldGroup>
  )
}
