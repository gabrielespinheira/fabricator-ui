"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"

import { Switch } from "@/styles/base-fabricator/ui/switch"
import { getShellPreviewQuery } from "@/app/(app)/(create)/lib/shell-preview"
import type {
  PlaygroundOptions,
  ShellProject,
} from "@/app/(view)/app-shell/_lib/options"

import { ShellIllustration } from "./shell-illustration"
import { StepFooter } from "./step-parts"

const LINK_CLASS =
  "rounded-sm text-foreground underline underline-offset-4 outline-none hover:text-foreground/80 focus-visible:ring-1 focus-visible:ring-focus-ring"

/** Where the shell's one file goes, for the apps a project has. */
function describeTargets({ hasWeb, hasDesktop, hasMobile }: ShellProject) {
  if (!hasWeb) return "It's one file in your app, yours to change."
  if (hasMobile) {
    return "It's one file for web and desktop and one for React Native, yours to change."
  }
  if (hasDesktop) {
    return "It's one file, yours to change, in the browser and in your desktop window."
  }
  return "It's one file in your project, yours to change."
}

/** What the App Shell is, drawn in the chosen look, and whether to add it. */
export function ShellControls({
  options,
  isIncluded,
  onIncludedChange,
  project,
  hasTauriMobile,
  onBack,
  onNext,
}: {
  options: PlaygroundOptions
  isIncluded: boolean
  onIncludedChange: (isIncluded: boolean) => void
  project: ShellProject
  hasTauriMobile: boolean
  onBack: () => void
  onNext: () => void
}) {
  const id = React.useId()

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Every page sits in the App Shell: a sidebar and a header on wide
        screens, a bottom bar on phones.{" "}
        {hasTauriMobile
          ? "Tauri mobile uses the same App Shell from apps/web."
          : describeTargets(project)}{" "}
        <Link
          href={`/app-shell${getShellPreviewQuery(options)}`}
          target="_blank"
          className={LINK_CLASS}
        >
          Try it live
        </Link>
      </p>
      <ShellIllustration
        options={options}
        className={cn(
          "transition-[opacity,filter] duration-move ease-move",
          !isIncluded && "opacity-40 grayscale"
        )}
      />
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface-3 px-4 py-3 shadow-surface-1 dark:bg-surface-2 dark:shadow-surface-2">
        <label htmlFor={id} className="flex cursor-pointer flex-col gap-0.5">
          <span className="text-sm font-medium">Add the App Shell</span>
          <span className="text-[13px] text-muted-foreground">
            Turn it off to start from a blank page.
          </span>
        </label>
        <Switch
          id={id}
          checked={isIncluded}
          onCheckedChange={onIncludedChange}
        />
      </div>
      <StepFooter onBack={onBack} onNext={onNext} nextLabel="Next: extras" />
    </div>
  )
}
