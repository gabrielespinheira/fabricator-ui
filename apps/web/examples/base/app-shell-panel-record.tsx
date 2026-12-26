"use client"

import * as React from "react"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelFooter,
  AppShellPanelHeader,
  AppShellPanelSection,
  AppShellPanelTitle,
  useShellPanel,
} from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/styles/base-fabricator/ui/table"

type Customer = {
  id: string
  name: string
  plan: string
  seats: number
  contact: string
}

const customers: Customer[] = [
  {
    id: "northwind",
    name: "Northwind",
    plan: "Business",
    seats: 48,
    contact: "Maya Chen",
  },
  {
    id: "harbor",
    name: "Harbor Labs",
    plan: "Team",
    seats: 12,
    contact: "Daniel Okafor",
  },
  {
    id: "fieldstone",
    name: "Fieldstone",
    plan: "Business",
    seats: 31,
    contact: "Nora Ahmed",
  },
]

function Customers() {
  const { setOpen } = useShellPanel("customer")
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const customer = customers.find((entry) => entry.id === selectedId)

  return (
    <>
      <AppShellMain>
        <AppShellHeader trigger="never">
          <span className="weight-medium">Customers</span>
        </AppShellHeader>
        <AppShellContent className="px-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead className="text-end">Seats</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((entry) => (
                <TableRow
                  key={entry.id}
                  data-state={entry.id === selectedId ? "selected" : undefined}
                >
                  <TableCell>
                    <button
                      type="button"
                      className="cursor-pointer rounded-sm weight-medium outline-none hover:underline focus-visible:ring-1 focus-visible:ring-ring"
                      onClick={() => {
                        setSelectedId(entry.id)
                        setOpen(true)
                      }}
                    >
                      {entry.name}
                    </button>
                  </TableCell>
                  <TableCell>{entry.plan}</TableCell>
                  <TableCell className="text-end tabular-nums">
                    {entry.seats}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </AppShellContent>
      </AppShellMain>
      <AppShellPanel
        id="customer"
        label="Customer"
        shortcut={null}
        // The row stays lit while its panel shows, however the panel closes.
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
      >
        <AppShellPanelHeader>
          <AppShellPanelTitle>
            {customer?.name ?? "Customer"}
          </AppShellPanelTitle>
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent>
          {customer && (
            <AppShellPanelSection label="Account">
              <dl className="grid grid-cols-[auto_1fr] gap-x-(--density-gap-24) gap-y-1.5">
                <dt className="text-muted-foreground">Plan</dt>
                <dd>{customer.plan}</dd>
                <dt className="text-muted-foreground">Seats</dt>
                <dd className="tabular-nums">{customer.seats}</dd>
                <dt className="text-muted-foreground">Contact</dt>
                <dd>{customer.contact}</dd>
              </dl>
            </AppShellPanelSection>
          )}
        </AppShellPanelContent>
        <AppShellPanelFooter>
          <Button variant="outline" className="flex-1">
            Open customer
          </Button>
        </AppShellPanelFooter>
      </AppShellPanel>
    </>
  )
}

export function AppShellPanelRecord() {
  return (
    <AppShell storage={null} minMainWidth={320}>
      <Customers />
    </AppShell>
  )
}
