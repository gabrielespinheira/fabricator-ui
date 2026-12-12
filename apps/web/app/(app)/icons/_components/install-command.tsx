"use client"

import { CheckIcon, CopyIcon, TerminalIcon } from "@/lib/site-icons"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import { usePackageManager } from "@/hooks/use-package-manager"
import { PackageManagerTabs } from "@/components/package-manager-tabs"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

import { getInstallCommand } from "../lib/icons"

/** An install command in the reader's package manager, with a copy button. */
export function InstallCommand({ packages }: { packages: string[] }) {
  const { packageManager } = usePackageManager()
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  const command = getInstallCommand(packageManager, packages)

  return (
    <PackageManagerTabs className="rounded-xl bg-surface-2 p-1.5 shadow-surface-2">
      <div className="flex min-w-0 items-center gap-2 ps-2.5">
        <code className="min-w-0 flex-1 font-mono text-[13px] [overflow-wrap:anywhere]">
          {command}
        </code>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={isCopied ? "Copied" : "Copy the install command"}
          onClick={() => void copyToClipboard(command)}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </Button>
      </div>
    </PackageManagerTabs>
  )
}

export function InstallIconsPopover() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>
        <TerminalIcon data-icon="inline-start" />
        Install icons
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-88 max-w-[calc(100vw-2rem)]"
      >
        <PopoverTitle>Install Fabricator Icons</PopoverTitle>
        <InstallCommand packages={["@fabricator-ui/icons"]} />
      </PopoverContent>
    </Popover>
  )
}
