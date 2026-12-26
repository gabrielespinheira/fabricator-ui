"use client"

import * as React from "react"
import { PlusIcon, RotateCcwIcon } from "lucide-react"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelSection,
  AppShellPanelTitle,
  AppShellPanelTrigger,
} from "@/styles/base-fabricator/ui/app-shell"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"

const details = [
  { label: "Environment", value: "Production" },
  { label: "Commit", value: "8feefc0" },
  { label: "Author", value: "Maya Chen" },
  { label: "Duration", value: "1m 42s" },
]

const domains = ["app.northwind.dev", "northwind.dev"]

const events = [
  { title: "Traffic moved to this deploy", time: "9:41" },
  { title: "Health checks passed", time: "9:40" },
  { title: "Build finished", time: "9:39" },
  { title: "Maya pushed to main", time: "9:37" },
]

export function AppShellPanelInspector() {
  return (
    <AppShell storage={null} minMainWidth={320}>
      <AppShellMain>
        <AppShellHeader trigger="never">
          <span className="flex-1 weight-medium">Deployments</span>
          <AppShellPanelTrigger panel="deployment" />
        </AppShellHeader>
        <AppShellContent
          size="sm"
          className="flex flex-col gap-(--density-gap-8)"
        >
          <AppShellPageTitle>Keep select highlights aligned</AppShellPageTitle>
          <p className="text-muted-foreground">
            Live since 9:41 on app.northwind.dev.
          </p>
        </AppShellContent>
      </AppShellMain>
      <AppShellPanel
        id="deployment"
        label="Deployment"
        defaultOpen
        defaultWidth={320}
      >
        <AppShellPanelHeader>
          <AppShellPanelTitle />
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent>
          <AppShellPanelSection
            label="Details"
            actions={<Badge variant="secondary">Live</Badge>}
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-gap-24) gap-y-1.5">
              {details.map(({ label, value }) => (
                <React.Fragment key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 truncate">{value}</dd>
                </React.Fragment>
              ))}
            </dl>
          </AppShellPanelSection>
          <AppShellPanelSection
            label="Domains"
            actions={
              <Button variant="ghost" size="icon-xs" aria-label="Add domain">
                <PlusIcon />
              </Button>
            }
          >
            <ul className="flex flex-col gap-1.5">
              {domains.map((domain) => (
                <li key={domain} className="truncate">
                  {domain}
                </li>
              ))}
            </ul>
          </AppShellPanelSection>
          <AppShellPanelSection label="Activity" collapsible>
            <ItemGroup>
              {events.map(({ title, time }) => (
                <Item key={title} role="listitem" size="xs" className="px-0">
                  <ItemContent>
                    <ItemTitle>{title}</ItemTitle>
                    <ItemDescription className="tabular-nums">
                      {time}
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>
          </AppShellPanelSection>
        </AppShellPanelContent>
        <AppShellPanelFooter>
          <Button variant="outline" className="flex-1">
            <RotateCcwIcon data-icon="inline-start" />
            Roll back
          </Button>
        </AppShellPanelFooter>
      </AppShellPanel>
    </AppShell>
  )
}
