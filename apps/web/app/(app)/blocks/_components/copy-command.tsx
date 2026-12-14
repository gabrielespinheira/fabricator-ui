"use client"

import * as React from "react"

import { CheckIcon, CopyIcon } from "@/lib/site-icons"
import { cn } from "@/lib/utils"
import { useConfig } from "@/hooks/use-config"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/styles/base-fabricator/ui/tooltip"

import { getCliCommand } from "../_lib/blocks"

function subscribeNothing() {
  return () => {}
}

/** False during server rendering and hydration, true after. */
function useIsHydrated() {
  return React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  )
}

// A CLI command (`add mail-01`, `create my-app`) in the reader's package
// manager once the page knows it (before that, npm's, so the server's text
// matches).
export function CopyCommand({
  args,
  className,
}: {
  args: string
  className?: string
}) {
  const [config] = useConfig()
  const isHydrated = useIsHydrated()
  const { isCopied, copyToClipboard } = useCopyToClipboard()
  const command = getCliCommand(
    isHydrated ? config.packageManager : "npm",
    args
  )

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            onClick={() => void copyToClipboard(command)}
            className={cn(
              "group/copy flex h-(--density-36) max-w-full min-w-0 items-center gap-2.5 rounded-lg bg-foreground/[0.05] ps-3 pe-2.5 font-mono text-[12px] text-foreground transition-colors duration-feedback ease-feedback outline-none hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-(--density-icon-16) [&_svg]:shrink-0 [&_svg]:[stroke-width:var(--density-icon-stroke-16)]",
              className
            )}
          />
        }
      >
        <span className="sr-only">
          {isCopied ? "Copied: " : "Copy the command: "}
        </span>
        <span className="truncate">{command}</span>
        {isCopied ? (
          <CheckIcon />
        ) : (
          <CopyIcon className="text-muted-foreground group-hover/copy:text-foreground" />
        )}
      </TooltipTrigger>
      <TooltipContent>{isCopied ? "Copied" : "Copy command"}</TooltipContent>
    </Tooltip>
  )
}
