"use client"

import * as React from "react"
import {
  getPackageSetupError,
  getTauriMobileSetupError,
  hasTauriMobile,
} from "@fabricator-ui/setup"
import { createParser, useQueryState, useQueryStates } from "nuqs"

import {
  setSiteSettings,
  siteSettingsToTheme,
  useSiteSettings,
} from "@/lib/site-settings"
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
  DEFAULT_SETUP,
  getPackageAppsError,
  isPackageSetup,
  needsSourceForIcons,
  parseSetupParams,
  type Setup,
  type SetupChoices,
  setupParsers,
  withOfferedSignIn,
  withSignIn,
} from "@/app/(app)/(create)/lib/setup"
import {
  DEFAULT_PLAYGROUND_OPTIONS,
  playgroundParsers,
} from "@/app/(view)/app-shell/_lib/options"

import { ExtrasControls } from "./extras-step"
import { InstallStep } from "./install-step"
import { LookControls } from "./look-step"
import { ProjectControls } from "./project-step"
import { SourceNote } from "./source-note"

const STEPS = [
  { value: "project", label: "Project" },
  { value: "look", label: "Look" },
  { value: "extras", label: "Extras" },
  { value: "install", label: "Install" },
] as const

export type StepName = (typeof STEPS)[number]["value"]

const STEP_NAMES = STEPS.map(({ value }) => value)

// The App Shell had a step of its own until Look took it in; old links name it.
const parseAsStep = createParser<StepName>({
  parse: (value) =>
    value === "shell"
      ? "look"
      : (STEP_NAMES.find((name) => name === value) ?? null),
  serialize: (value) => value,
})

/** The params a share link carries that live in the site settings. */
const SETTINGS_PARAMS = [
  ...LOOK_PARAM_NAMES,
  "surfaceExact",
  "iconLibrary",
  "sound",
]

/**
 * Opening a share link applies its look, sound and icons to the site
 * settings, so the whole site previews them, then drops them from the address.
 */
function useSettingsFromShareLink() {
  React.useEffect(() => {
    const url = new URL(window.location.href)
    if (!SETTINGS_PARAMS.some((name) => url.searchParams.has(name))) return

    const { look, iconLibrary, sound } = parseSetupParams(url.searchParams)
    setSiteSettings({
      iconLibrary,
      sound,
      surface: look.surface,
      colors: look.colors,
      radius: look.radius,
      motion: look.motion,
      density: look.density,
      loader: look.loader,
      spinner: look.spinner,
      iconStyle: look.iconStyle,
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
    parseAsStep
      .withDefault("project")
      .withOptions({ history: "push", scroll: true })
  )
  const [linked, setAllChoices] = useQueryStates(setupParsers)
  const choices = withOfferedSignIn(linked)
  const setChoices = (patch: Partial<SetupChoices>) =>
    setAllChoices(withSignIn(choices, patch))
  const [shell, setShell] = useQueryStates(playgroundParsers)
  const settings = useSiteSettings()
  useSettingsFromShareLink()
  useOldShareLink()

  const setup: Setup = {
    ...choices,
    shell,
    iconLibrary: settings.iconLibrary,
    sound: settings.sound,
    look: siteSettingsToTheme(settings),
  }

  const isTauriMobile =
    hasTauriMobile(choices) && choices.project !== "existing"

  const onDesktopRemoved = () => {
    void setShell({
      window: DEFAULT_PLAYGROUND_OPTIONS.window,
      fullscreen: DEFAULT_PLAYGROUND_OPTIONS.fullscreen,
      glass: DEFAULT_PLAYGROUND_OPTIONS.glass,
      ...(shell.tabs === "titlebar" ? { tabs: "main" as const } : {}),
    })
  }

  const isPackage = isPackageSetup(setup)
  const packageError = getPackageAppsError(choices)
  // The package has its own icons, so choosing it brings them back.
  const onUsePackage = () => {
    setSiteSettings({ iconLibrary: DEFAULT_SETUP.iconLibrary })
    void setChoices({ distribution: "package" })
  }
  const wantsPackage = choices.distribution === "package" && !packageError
  const sourceNote =
    wantsPackage && needsSourceForIcons(setup) ? (
      <SourceNote iconLibrary={setup.iconLibrary} onUsePackage={onUsePackage} />
    ) : null
  const mobileError =
    isTauriMobile && !enableTauriMobile
      ? "Tauri mobile setup is currently unavailable."
      : getTauriMobileSetupError(choices)
  const installError =
    mobileError ?? (isPackage ? getPackageSetupError(choices) : null)
  const current = STEP_NAMES.indexOf(step) + 1

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-8 px-4 pt-10 pb-16 sm:px-5">
      <h1 className="text-[28px] leading-tight font-medium tracking-[calc(var(--font-tracking,1)*-0.02em)]">
        Get started
      </h1>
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
            isPackage={isPackage}
            packageError={packageError}
            sourceNote={sourceNote}
            onUsePackage={onUsePackage}
            onChange={setChoices}
            onDesktopRemoved={onDesktopRemoved}
            onNext={() => setStep("look")}
          />
        ) : null}
        {step === "look" ? (
          <LookControls
            hasSourceNote={wantsPackage}
            sourceNote={sourceNote}
            shell={shell}
            hasShell={choices.appShell}
            onHasShellChange={(appShell) => setChoices({ appShell })}
            onBack={() => setStep("project")}
            onNext={() => setStep("extras")}
          />
        ) : null}
        {step === "extras" ? (
          <ExtrasControls
            choices={choices}
            isPackage={isPackage}
            onChange={setChoices}
            onBack={() => setStep("look")}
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
