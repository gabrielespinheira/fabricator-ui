"use client"

import * as React from "react"
import { CircleCheckIcon, FileDiffIcon, MessageSquareIcon } from "lucide-react"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPageTitle,
  AppShellPanel,
  AppShellPanelBack,
  AppShellPanelClose,
  AppShellPanelExpand,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelTabs,
  AppShellPanelTrigger,
  AppShellPanelView,
  useShellPanel,
} from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import { FileDiff, FileDiffStats } from "@/styles/base-fabricator/ui/file-diff"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/styles/base-fabricator/ui/item"

type Change = {
  path: string
  added: number
  removed: number
  patch: string
}

const changes: Change[] = [
  {
    path: "src/billing/invoice.ts",
    added: 3,
    removed: 1,
    patch: [
      "@@ -8,6 +8,8 @@ export function getTotal(invoice: Invoice) {",
      "   const lines = invoice.lines.filter((line) => !line.isVoid)",
      "-  return lines.reduce((sum, line) => sum + line.amount, 0)",
      "+  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)",
      "+  const credit = invoice.credit ?? 0",
      "+  return Math.max(0, subtotal - credit)",
      " }",
    ].join("\n"),
  },
  {
    path: "src/billing/credit.ts",
    added: 2,
    removed: 0,
    patch: [
      "@@ -1,3 +1,5 @@",
      " export type Credit = {",
      "   amount: number",
      "+  /** Unused credit goes back to the balance. */",
      "+  expiresAt: Date | null",
      " }",
    ].join("\n"),
  },
  {
    path: "src/billing/invoice.test.ts",
    added: 3,
    removed: 0,
    patch: [
      '@@ -21,3 +21,6 @@ describe("getTotal", () => {',
      '+  it("never goes below zero", () => {',
      "+    expect(getTotal({ lines: [], credit: 50 })).toBe(0)",
      "+  })",
      " })",
    ].join("\n"),
  },
]

const checks = [
  { name: "Unit tests", detail: "214 passed in 12s" },
  { name: "Typecheck", detail: "No errors" },
]

function getFileName(path: string) {
  return path.slice(path.lastIndexOf("/") + 1)
}

function ReviewPanel() {
  const { reveal } = useShellPanel("review")
  const [path, setPath] = React.useState(changes[0]?.path)
  const change = changes.find((entry) => entry.path === path)

  return (
    <AppShellPanel
      id="review"
      label="Review"
      defaultOpen
      defaultWidth={400}
      maxWidth={720}
      views={[
        {
          value: "files",
          label: "Files",
          icon: FileDiffIcon,
          badge: changes.length,
        },
        {
          value: "checks",
          label: "Checks",
          icon: CircleCheckIcon,
          badge: checks.length,
        },
        { value: "notes", label: "Notes", icon: MessageSquareIcon },
        // Opened from a row under Files, so it has a way back and no tab.
        { value: "file", label: "File", parent: "files" },
      ]}
    >
      <AppShellPanelHeader>
        <AppShellPanelBack>
          {change && getFileName(change.path)}
        </AppShellPanelBack>
        <AppShellPanelTabs />
        <AppShellPanelExpand />
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelView value="files" className="px-2">
        <ItemGroup role="group" aria-label="Changed files">
          {changes.map((entry) => (
            <Item
              key={entry.path}
              size="xs"
              className="flex-nowrap text-start hover:bg-hover"
              render={
                <button
                  type="button"
                  onClick={() => {
                    setPath(entry.path)
                    reveal("file")
                  }}
                />
              }
            >
              <ItemContent className="min-w-0">
                <ItemTitle>{getFileName(entry.path)}</ItemTitle>
                <ItemDescription className="truncate">
                  {entry.path}
                </ItemDescription>
              </ItemContent>
              <ItemActions>
                <FileDiffStats added={entry.added} removed={entry.removed} />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </AppShellPanelView>
      <AppShellPanelView value="file" className="px-3">
        {change && (
          <FileDiff key={change.path} path={change.path} patch={change.patch} />
        )}
      </AppShellPanelView>
      <AppShellPanelView value="checks" className="px-2">
        <ItemGroup>
          {checks.map(({ name, detail }) => (
            <Item key={name} role="listitem" size="xs">
              <ItemContent>
                <ItemTitle>{name}</ItemTitle>
                <ItemDescription>{detail}</ItemDescription>
              </ItemContent>
            </Item>
          ))}
        </ItemGroup>
      </AppShellPanelView>
      <AppShellPanelView
        value="notes"
        className="px-4 pt-2 text-muted-foreground"
      >
        No notes yet. Select lines in a file to add one.
      </AppShellPanelView>
      <AppShellPanelFooter view="files">
        <Button className="flex-1">Approve</Button>
        <Button variant="outline" className="flex-1">
          Request changes
        </Button>
      </AppShellPanelFooter>
    </AppShellPanel>
  )
}

export function AppShellPanelReview() {
  return (
    <AppShell storage={null} minMainWidth={320}>
      <AppShellMain>
        <AppShellHeader trigger="never">
          <span className="flex-1 weight-medium">Pull requests</span>
          <AppShellPanelTrigger panel="review" />
        </AppShellHeader>
        <AppShellContent
          size="sm"
          className="flex flex-col gap-(--density-gap-8)"
        >
          <AppShellPageTitle>Apply credit to open invoices</AppShellPageTitle>
          <p className="text-muted-foreground">
            Subtracts a customer&apos;s credit before the total is charged.
          </p>
        </AppShellContent>
      </AppShellMain>
      <ReviewPanel />
    </AppShell>
  )
}
