"use client"

import * as React from "react"

import { LookBar } from "@/components/fabricator/look/look-bar"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import type { PlaygroundOptions } from "@/app/(view)/app-shell/_lib/options"

import { ShellIllustration } from "./shell-illustration"
import { StepFooter } from "./step-parts"

/**
 * The look, set in the homepage's bar and shown on a real app, and whether that
 * app comes with the App Shell. The look is the site's own, so the whole site
 * follows it.
 */
export function LookControls({
  isPackage,
  shell,
  hasShell,
  onHasShellChange,
  onBack,
  onNext,
}: {
  isPackage: boolean
  shell: PlaygroundOptions
  hasShell: boolean
  onHasShellChange: (hasShell: boolean) => void
  onBack: () => void
  onNext: () => void
}) {
  const id = React.useId()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <LookBar isPackage={isPackage} hasLink={false} />
        <div className="flex items-center gap-3">
          <label htmlFor={id} className="cursor-pointer text-sm font-medium">
            App Shell
          </label>
          <Switch
            id={id}
            checked={hasShell}
            onCheckedChange={onHasShellChange}
          />
        </div>
      </div>
      <ShellIllustration options={shell} hasShell={hasShell} />
      <StepFooter onBack={onBack} onNext={onNext} />
    </div>
  )
}
