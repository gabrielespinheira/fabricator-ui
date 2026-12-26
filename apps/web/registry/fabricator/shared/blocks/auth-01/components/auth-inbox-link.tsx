"use client"

import { cn } from "cn"

import { getInbox } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Opens a personal address's web inbox; nothing for a company's. */
export function AuthInboxLink({ email }: { email: string }) {
  const inbox = getInbox(email)
  if (!inbox) return null

  return (
    <a
      href={inbox.href}
      target="_blank"
      rel="noreferrer"
      data-slot="button"
      className={cn(buttonVariants({ variant: "outline" }), "w-full")}
    >
      Open {inbox.name}
      <IconPlaceholder
        lucide="ArrowUpRightIcon"
        tabler="IconArrowUpRight"
        hugeicons="ArrowUpRight01Icon"
        phosphor="ArrowUpRightIcon"
        remixicon="RiArrowRightUpLine"
        data-icon="inline-end"
      />
    </a>
  )
}
