"use client"

import { APP_ICONS } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import {
  SaasList,
  SaasRow,
  SaasStatusLabel,
} from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { getLinkedRecords } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
  useShellPanel,
} from "@/registry/bases/__base__/ui/app-shell"

// One view, so its toggle stays in the header beside another panel's.
const VIEWS = [{ value: "linked", label: "Northwind" }]

/** Everything linked to Northwind, beside whichever app is open. */
export function SaasLinkedPanel() {
  const { state, open } = useSaas()
  const panel = useShellPanel("linked")

  return (
    <AppShellPanel
      id="linked"
      label="Northwind"
      views={VIEWS}
      defaultWidth={300}
    >
      <AppShellPanelHeader>
        <AppShellPanelTitle>Northwind</AppShellPanelTitle>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent>
        <SaasList className="px-(--density-8) pb-(--density-gap-16)">
          {getLinkedRecords(state).map((record) => (
            <SaasRow
              key={record.app}
              media={
                <span className="text-muted-foreground [&_svg]:size-(--density-icon-18)">
                  {APP_ICONS[record.app]}
                </span>
              }
              title={record.title}
              description={<SaasStatusLabel status={record.status} />}
              isCurrent={state.app === record.app}
              onClick={() => {
                open(record.app, record.recordId)
                // Where the panel covers the app, step aside to show it.
                if (panel.isFloating) panel.setOpen(false)
              }}
            />
          ))}
        </SaasList>
      </AppShellPanelContent>
    </AppShellPanel>
  )
}
