import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  APP_LABELS,
  SAAS_GROUPS,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-apps"
import {
  getSearchRecords,
  type SaasApp,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { APP_ICONS } from "@/registry/native/blocks/saas-01/components/saas-icons"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/registry/native/ui/command"
import { Text } from "@/registry/native/ui/text"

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
      <Command className="h-auto bg-transparent">
        <CommandInput placeholder="Search every app" autoFocus />
        <CommandList>
          <CommandEmpty>Nothing found. Try an app or a customer.</CommandEmpty>
          <CommandGroup heading="Apps">
            {SAAS_GROUPS.flatMap(({ apps }) => apps).map(({ id, label }) => (
              <CommandItem key={id} value={label} onSelect={() => go(id)}>
                {APP_ICONS[id]}
                <Text>{label}</Text>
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
                <Text numberOfLines={1} className="min-w-0 flex-1">
                  {title}
                </Text>
                <Text variant="sm" tone="muted" className="shrink-0">
                  {APP_LABELS[app]}
                </Text>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
