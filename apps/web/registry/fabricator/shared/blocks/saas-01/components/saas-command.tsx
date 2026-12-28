"use client"

import { APP_ICONS } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  APP_LABELS,
  SAAS_GROUPS,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import {
  getSearchRecords,
  type SaasApp,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/registry/bases/__base__/ui/command"

/** Opens any app or record by name. */
export function SaasCommand({
  isOpen,
  onOpenChange,
}: {
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  const { state, open } = useSaas()
  const go = (app: SaasApp, recordId?: string) => {
    onOpenChange(false)
    open(app, recordId)
  }

  return (
    <CommandDialog
      open={isOpen}
      onOpenChange={onOpenChange}
      title="Search"
      description="Find an app or a record in any of them"
    >
      <Command>
        <CommandInput placeholder="Search every app" />
        <CommandList>
          <CommandEmpty>Nothing found. Try an app or a customer.</CommandEmpty>
          <CommandGroup heading="Apps">
            {SAAS_GROUPS.flatMap(({ apps }) => apps).map(({ id, label }) => (
              <CommandItem key={id} value={label} onSelect={() => go(id)}>
                {APP_ICONS[id]}
                <span>{label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Records">
            {getSearchRecords(state).map(({ app, recordId, title, detail }) => (
              <CommandItem
                key={`${app}-${recordId}`}
                value={`${title} ${detail} ${APP_LABELS[app]} ${recordId}`}
                onSelect={() => go(app, recordId)}
              >
                {APP_ICONS[app]}
                <span className="min-w-0 flex-1 truncate">{title}</span>
                <span className="shrink-0 text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground">
                  {APP_LABELS[app]}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
