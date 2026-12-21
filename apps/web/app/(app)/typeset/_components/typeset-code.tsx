"use client"

import { forPackageManager } from "@fabricator-ui/setup"

import { CheckIcon, CodeIcon, CopyIcon } from "@/lib/site-icons"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { usePackageManager } from "@/hooks/use-package-manager"
import { PackageManagerTabs } from "@/components/package-manager-tabs"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/styles/base-fabricator/ui/dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import { Text } from "@/styles/base-fabricator/ui/text"

import {
  describePairing,
  getAgentPrompt,
  getApplyCommand,
  getCreateCommand,
  getInstalledFonts,
  getTypefaceLabel,
  type Pairing,
} from "../_lib/typeset"

function CopyButton({ value, label }: { value: string; label: string }) {
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className="shrink-0"
      aria-label={isCopied ? "Copied" : label}
      onClick={() => void copyToClipboard(value)}
    >
      {isCopied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}

/** One command in the reader's package manager, with a copy button. */
function Command({ command, label }: { command: string; label: string }) {
  const { packageManager } = usePackageManager()
  const value = forPackageManager(command, packageManager)
  return (
    <PackageManagerTabs className="rounded-xl bg-surface-2 p-1.5 shadow-surface-2">
      <div className="flex min-w-0 items-start gap-2 ps-2.5 pt-1.5">
        <code className="min-w-0 flex-1 pb-1.5 font-mono text-[13px] leading-5 [overflow-wrap:anywhere]">
          {value}
        </code>
        <CopyButton value={value} label={label} />
      </div>
    </PackageManagerTabs>
  )
}

/** The commands and the agent prompt that install a pairing. */
export function TypesetCode({
  pairing,
  siteUrl,
}: {
  pairing: Pairing
  siteUrl: string
}) {
  const fonts = getInstalledFonts(pairing)
  const prompt = getAgentPrompt(siteUrl, pairing)
  const usesSystem = pairing.heading === "sf-pro" || pairing.body === "sf-pro"

  return (
    <Dialog>
      <DialogTrigger render={<Button />}>
        <CodeIcon data-icon="inline-start" />
        Get code
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Use this pairing</DialogTitle>
          <DialogDescription>
            {describePairing(pairing)}. Installs{" "}
            {fonts.map((font) => getTypefaceLabel(font)).join(" and ")}
            {usesSystem
              ? "; SF Pro is the Apple system font, so Apple devices draw it and others get Inter."
              : "."}
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="existing" className="min-w-0 gap-4">
          <TabsList aria-label="Where to use it">
            <TabsTrigger value="existing">Your project</TabsTrigger>
            <TabsTrigger value="new">New project</TabsTrigger>
            <TabsTrigger value="prompt">Prompt</TabsTrigger>
          </TabsList>
          <TabsContent value="existing" className="flex flex-col gap-3">
            <Command
              command={getApplyCommand(siteUrl, pairing)}
              label="Copy the apply command"
            />
            <Text variant="sm" tone="muted">
              Changes only the fonts: your colours, components and code stay as
              they are.
            </Text>
          </TabsContent>
          <TabsContent value="new" className="flex flex-col gap-3">
            <Command
              command={getCreateCommand(pairing)}
              label="Copy the create command"
            />
            <Text variant="sm" tone="muted">
              Starts a project with this pairing. Pick the rest of its look on
              Get started.
            </Text>
          </TabsContent>
          <TabsContent value="prompt" className="flex flex-col gap-3">
            <div className="flex min-w-0 items-start gap-2 rounded-xl bg-surface-2 p-1.5 ps-4 pt-3 shadow-surface-2">
              <pre
                tabIndex={0}
                aria-label="Prompt"
                className="max-h-72 min-w-0 flex-1 overflow-auto rounded-md pb-1.5 font-mono text-[13px] leading-5 whitespace-pre-wrap outline-none focus-visible:ring-1 focus-visible:ring-focus-ring"
              >
                {prompt}
              </pre>
              <CopyButton value={prompt} label="Copy the prompt" />
            </div>
            <Text variant="sm" tone="muted">
              For a coding agent working in a project that uses Fabricator UI.
            </Text>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
