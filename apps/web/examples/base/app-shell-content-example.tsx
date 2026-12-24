"use client"

import * as React from "react"
import { SearchIcon } from "lucide-react"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  AppShellStatusBar,
} from "@/styles/base-fabricator/ui/app-shell"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/styles/base-fabricator/ui/input-group"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"

const MILESTONES = [
  { name: "Design review", detail: "May 12 · Olivia Martin" },
  { name: "Beta release", detail: "May 19 · Jackson Lee" },
  { name: "Pricing page", detail: "May 21 · Isabella Nguyen" },
  { name: "Docs freeze", detail: "May 26 · William Kim" },
  { name: "Launch email", detail: "June 1 · Sofia Davis" },
  { name: "Public launch", detail: "June 2 · Olivia Martin" },
]

// The header and the filter row stay in place, the content scrolls under them,
// and the status bar sits on the frame.
export function AppShellContentExample() {
  const [query, setQuery] = React.useState("")
  const milestones = MILESTONES.filter(({ name, detail }) =>
    `${name} ${detail}`.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <AppShell storage={null}>
      <AppShellMain>
        <AppShellHeader trigger="never">
          <span className="min-w-0 flex-1 truncate weight-medium">Launch</span>
        </AppShellHeader>
        <search className="shrink-0 px-4 pt-2 md:px-6">
          <InputGroup className="mx-auto max-w-2xl">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="Filter milestones"
              placeholder="Filter milestones"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </InputGroup>
        </search>
        <AppShellContent
          size="sm"
          tabIndex={0}
          role="region"
          aria-label="Milestones"
        >
          <AppShellPageTitle>Milestones</AppShellPageTitle>
          <ItemGroup className="mt-4">
            {milestones.map(({ name, detail }) => (
              <Item key={name} role="listitem" size="sm" className="px-0">
                <ItemContent>
                  <ItemTitle>{name}</ItemTitle>
                  <ItemDescription>{detail}</ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>
          {milestones.length === 0 && (
            <p className="type-sm text-muted-foreground">
              No milestones match.
            </p>
          )}
        </AppShellContent>
      </AppShellMain>
      <AppShellStatusBar>
        <span>All changes saved</span>
        <span className="ms-auto">{milestones.length} milestones</span>
      </AppShellStatusBar>
    </AppShell>
  )
}
