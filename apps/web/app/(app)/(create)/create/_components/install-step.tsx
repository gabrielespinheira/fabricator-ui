"use client"

import * as React from "react"
import { LinkIcon } from "@fabricator-ui/icons"
import { getAgentPrompt } from "@fabricator-ui/setup"
import { cn } from "cn"

import { CheckIcon } from "@/lib/site-icons"
import { useHydrated } from "@/hooks/use-hydrated"
import { usePackageManager } from "@/hooks/use-package-manager"
import { CopyButton, copyToClipboardWithMeta } from "@/components/copy-button"
import { PackageManagerTabs } from "@/components/package-manager-tabs"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import {
  buildSetupCommand,
  getCommandLines,
  isPackageSetup,
  type Setup,
  setupNeedsBun,
  setupToParams,
  toProjectSetup,
} from "@/app/(app)/(create)/lib/setup"

import { CommandText } from "./setup-command"
import { StepFooter } from "./step-parts"

/** A link to this step with the setup, look included. */
function shareLink(setup: Setup) {
  const params = setupToParams(setup)
  params.set("step", "install")
  return `${window.location.origin}/create?${params}`
}

/** Copies a link to this setup, and says so for two seconds. */
function ShareButton({ setup }: { setup: Setup }) {
  const [isCopied, setIsCopied] = React.useState(false)

  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [isCopied])

  return (
    <Button
      variant="ghost"
      onClick={async () => {
        if (await copyToClipboardWithMeta(shareLink(setup))) setIsCopied(true)
      }}
    >
      {isCopied ? (
        <CheckIcon data-icon="inline-start" />
      ) : (
        <LinkIcon data-icon="inline-start" />
      )}
      {/* Both labels share one cell, so the button keeps its width. */}
      <span className="grid">
        <span
          className={cn("col-start-1 row-start-1", isCopied && "invisible")}
        >
          Share setup
        </span>
        <span
          className={cn("col-start-1 row-start-1", !isCopied && "invisible")}
        >
          Link copied
        </span>
      </span>
    </Button>
  )
}

/**
 * Package manager tabs around a command, or a plain heading when the setup
 * installs with Bun whichever tab is picked.
 */
function CommandFrame({
  needsBun,
  heading,
  children,
}: {
  needsBun: boolean
  heading: React.ReactNode
  children: React.ReactNode
}) {
  if (!needsBun) {
    return (
      <PackageManagerTabs className="h-full gap-3" heading={heading}>
        {children}
      </PackageManagerTabs>
    )
  }
  return (
    <div className="flex h-full min-w-0 flex-col gap-3">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {heading}
        <p className="text-[13px] text-muted-foreground">
          Bun runs this project’s tooling
        </p>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  )
}

/** The last step: one command to run, or one prompt to paste. */
export function InstallStep({
  setup,
  error,
  fixLabel,
  onFix,
  onBack,
}: {
  setup: Setup
  /** Why this setup can't install; the step asks to fix it instead. */
  error: string | null
  fixLabel: string
  onFix: () => void
  onBack: () => void
}) {
  const { packageManager } = usePackageManager()
  const isWindows = useHydrated() && navigator.userAgent.includes("Windows")

  if (error) {
    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col items-start gap-4">
          <p role="alert" className="text-sm text-muted-foreground">
            {error}
          </p>
          <Button variant="outline" onClick={onFix}>
            {fixLabel}
          </Button>
        </div>
        <StepFooter onBack={onBack} />
      </div>
    )
  }

  const needsBun = setupNeedsBun(setup)
  const command = buildSetupCommand(setup, packageManager)
  const prompt = getAgentPrompt(toProjectSetup(setup), packageManager)
  const where =
    setup.project === "existing"
      ? isPackageSetup(setup)
        ? "Run it in the React web app’s folder."
        : "Run it in your project’s root folder."
      : "Run it in the folder you keep your projects in."

  const terminal = (
    <CommandFrame
      needsBun={needsBun}
      heading={<p className="text-[13px] text-muted-foreground">{where}</p>}
    >
      <figure className="relative h-full min-h-64 overflow-hidden rounded-xl bg-code">
        <CommandText
          command={command}
          className="my-4 ms-4 me-12 text-sm leading-relaxed"
        />
        <CopyButton
          value={isWindows ? command : getCommandLines(command).join("\n")}
          event="copy_npm_command"
          className="top-2.5"
        />
      </figure>
    </CommandFrame>
  )
  const agent = (
    <CommandFrame
      needsBun={needsBun}
      heading={
        <p className="text-[13px] text-muted-foreground">
          Paste it into your agent. It runs the setup for you.
        </p>
      }
    >
      <figure className="relative h-full min-h-64 overflow-hidden rounded-xl bg-code">
        <section
          // It scrolls, with nothing in it to focus, so keys reach it here.
          tabIndex={0}
          aria-label="The prompt for your AI agent"
          className="absolute inset-0 no-scrollbar scroll-fade-y overflow-y-auto py-4 ps-4 pe-12 font-mono text-[13px] leading-relaxed wrap-anywhere whitespace-pre-wrap text-foreground/80 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          {prompt}
        </section>
        <CopyButton
          value={prompt}
          event="copy_agent_prompt"
          className="top-2.5"
        />
      </figure>
    </CommandFrame>
  )

  return (
    <div className="flex flex-col gap-8">
      <Tabs defaultValue="terminal" className="gap-6">
        <TabsList aria-label="How to install" className="w-full">
          <TabsTrigger value="terminal">Terminal</TabsTrigger>
          <TabsTrigger value="agent">AI agent</TabsTrigger>
        </TabsList>
        {/* The panels share one cell with an invisible copy of both, so the
            cell is always as tall as the taller one, and both boxes fill
            it: switching tabs moves nothing. (Tailwind's preflight hides [hidden] with
            !important, so a kept-mounted panel can't hold the space.) One
            column as wide as the step: a long --look value in the prompt
            would otherwise widen it past the page. */}
        <div className="grid grid-cols-1">
          <TabsContent value="terminal" className="col-start-1 row-start-1">
            {terminal}
          </TabsContent>
          <TabsContent value="agent" className="col-start-1 row-start-1">
            {agent}
          </TabsContent>
          <div
            aria-hidden
            inert
            className="invisible col-start-1 row-start-1 grid grid-cols-1"
          >
            <div className="col-start-1 row-start-1">{terminal}</div>
            <div className="col-start-1 row-start-1">{agent}</div>
          </div>
        </div>
      </Tabs>
      <div className="flex items-center justify-between gap-3">
        <StepFooter onBack={onBack} />
        <ShareButton setup={setup} />
      </div>
    </div>
  )
}
