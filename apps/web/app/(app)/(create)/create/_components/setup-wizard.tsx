"use client"

import * as React from "react"
import {
  getPackageSetupError,
  getTauriMobileSetupError,
  hasTauriMobile,
} from "@fabricator-ui/setup"
import { parseAsStringLiteral, useQueryState, useQueryStates } from "nuqs"

import { setSiteSettings, useSiteSettings } from "@/lib/site-settings"
import { LOOK_PARAM_NAMES } from "@/registry/fabricator/look"
import {
  Stepper,
  StepperContent,
  StepperIndicator,
  StepperItem,
  StepperTitle,
  StepperTrigger,
} from "@/styles/base-fabricator/ui/stepper"
import {
  getShellProject,
  parseSetupParams,
  setupParsers,
  getPackageAppsError,
  isPackageSetup,
  type Setup,
} from "@/app/(app)/(create)/lib/setup"
import {
  DEFAULT_PLAYGROUND_OPTIONS,
  playgroundParsers,
} from "@/app/(view)/app-shell/_lib/options"

import { ExtrasControls } from "./extras-step"
import { InstallStep } from "./install-step"
import { LookControls } from "./look-step"
import { ProjectControls } from "./project-step"
import { ShellControls } from "./shell-step"

const STEPS = [
  { value: "project", label: "Project" },
  { value: "look", label: "Look" },
  { value: "shell", label: "Shell" },
  { value: "extras", label: "Extras" },
  { value: "install", label: "Install" },
] as const

export type StepName = (typeof STEPS)[number]["value"]

const STEP_NAMES = STEPS.map(({ value }) => value)

/** The params a share link carries that live in the site settings. */
const SETTINGS_PARAMS = [...LOOK_PARAM_NAMES, "iconLibrary", "spinner", "sound"]

/**
 * Opening a share link applies its look, sound and icons to the site
 * settings, so the whole site previews them, then drops them from the address.
 */
function useSettingsFromShareLink() {
  React.useEffect(() => {
    const url = new URL(window.location.href)
    if (!SETTINGS_PARAMS.some((name) => url.searchParams.has(name))) return

    const { look, iconLibrary, spinner, sound } = parseSetupParams(
      url.searchParams
    )
    setSiteSettings({
      iconLibrary,
      spinner,
      sound,
      surface: look.surface,
      colors: look.colors,
      radius: look.radius,
      motion: look.motion,
      density: look.density,
      loader: look.loader,
      font: look.font,
    })
    for (const name of SETTINGS_PARAMS) url.searchParams.delete(name)
    window.history.replaceState(window.history.state, "", url)
  }, [])
}

/**
 * Old links name `monorepo` and `assistant`, which are `project` and
 * `assistants` now: moves them over once, then drops them from the address.
 */
function useOldShareLink() {
  const [, setChoices] = useQueryStates(setupParsers)
  React.useEffect(() => {
    const url = new URL(window.location.href)
    if (
      !url.searchParams.has("monorepo") &&
      !url.searchParams.has("assistant")
    ) {
      return
    }
    const { project, assistants } = parseSetupParams(url.searchParams)
    url.searchParams.delete("monorepo")
    url.searchParams.delete("assistant")
    window.history.replaceState(window.history.state, "", url)
    void setChoices({ project, assistants })
  }, [setChoices])
}

export function SetupWizard({
  enableTauriMobile,
}: {
  enableTauriMobile: boolean
}) {
  const [step, setStep] = useQueryState(
    "step",
    parseAsStringLiteral(STEP_NAMES)
      .withDefault("project")
      .withOptions({ history: "push", scroll: true })
  )
  const [choices, setChoices] = useQueryStates(setupParsers)
  const [shell, setShell] = useQueryStates(playgroundParsers)
  const settings = useSiteSettings()
  useSettingsFromShareLink()
  useOldShareLink()

  const setup: Setup = {
    ...choices,
    shell,
    iconLibrary: settings.iconLibrary,
    spinner: settings.spinner,
    sound: settings.sound,
    look: {
      surface: settings.surface,
      colors: settings.colors,
      radius: settings.radius,
      motion: settings.motion,
      density: settings.density,
      loader: settings.loader,
      font: settings.font,
    },
  }

  const project = getShellProject(choices)
  const isTauriMobile =
    hasTauriMobile(choices) && choices.project !== "existing"
  const shellProject = isTauriMobile
    ? { ...project, hasWeb: true, hasMobile: false }
    : project

  const onDesktopRemoved = () => {
    void setShell({
      window: DEFAULT_PLAYGROUND_OPTIONS.window,
      fullscreen: DEFAULT_PLAYGROUND_OPTIONS.fullscreen,
      glass: DEFAULT_PLAYGROUND_OPTIONS.glass,
      ...(shell.tabs === "titlebar" ? { tabs: "main" as const } : {}),
    })
  }

  const isPackage = isPackageSetup(choices)
  const packageError = getPackageAppsError(choices)
  const mobileError =
    isTauriMobile && !enableTauriMobile
      ? "Tauri mobile setup is currently unavailable."
      : getTauriMobileSetupError(choices)
  const installError =
    mobileError ?? (isPackage ? getPackageSetupError(choices) : null)
  const current = STEP_NAMES.indexOf(step) + 1

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 pt-10 pb-16 sm:px-5">
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-medium tracking-[-0.02em]">
          Get started
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Every step has a sensible default, so skip to Install whenever you
          like.
        </p>
      </header>
      <Stepper
        value={current}
        onValueChange={(value) => {
          const next = STEP_NAMES[value - 1]
          if (next) void setStep(next)
        }}
        aria-label="Setup steps"
      >
        {STEPS.map((item, index) => (
          <StepperItem
            key={item.value}
            step={index + 1}
            invalid={item.value === "install" && Boolean(installError)}
          >
            <StepperTrigger>
              <StepperIndicator />
              <StepperContent>
                <StepperTitle>{item.label}</StepperTitle>
              </StepperContent>
            </StepperTrigger>
          </StepperItem>
        ))}
      </Stepper>
      <section aria-label={STEPS[current - 1].label}>
        {step === "project" ? (
          <ProjectControls
            choices={choices}
            enableTauriMobile={enableTauriMobile}
            packageError={packageError}
            onChange={setChoices}
            onDesktopRemoved={onDesktopRemoved}
            onNext={() => setStep("look")}
          />
        ) : null}
        {step === "look" ? (
          <LookControls
            isPackage={isPackage}
            onBack={() => setStep("project")}
            onNext={() => setStep("shell")}
          />
        ) : null}
        {step === "shell" ? (
          <ShellControls
            options={shell}
            isIncluded={choices.appShell}
            onIncludedChange={(appShell) => setChoices({ appShell })}
            project={shellProject}
            hasTauriMobile={isTauriMobile}
            onBack={() => setStep("look")}
            onNext={() => setStep("extras")}
          />
        ) : null}
        {step === "extras" ? (
          <ExtrasControls
            choices={choices}
            onChange={setChoices}
            onBack={() => setStep("shell")}
            onNext={() => setStep("install")}
          />
        ) : null}
        {step === "install" ? (
          <InstallStep
            setup={setup}
            error={installError}
            onFix={() => setStep("project")}
            fixLabel={
              mobileError ? "Change app settings" : "Change install method"
            }
            onBack={() => setStep("extras")}
          />
        ) : null}
      </section>
    </div>
  )
}
