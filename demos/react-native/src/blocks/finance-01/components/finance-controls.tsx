// The overview's controls: the period tabs and what stands beside them, the
// refresh button, the page menu and the toasts.
import * as React from "react"
import {
  ArrowLeftRightIcon,
  DownloadIcon,
  FileTextIcon,
  HistoryIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  FINANCE_PERIODS,
  isFinancePeriod,
  type FinancePeriod,
} from "@/registry/bases/__base__/blocks/finance-01/lib/finance-model"
import { Button } from "@/registry/native/ui/button"
import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { toast } from "@/registry/native/ui/sonner"
import { Spinner } from "@/registry/native/ui/spinner"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/registry/native/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

export type FinancePageAction =
  | "transfer"
  | "request"
  | "statement"
  | "export"
  | "settings"

/** The period presets, what stands beside them, and the cards they change. */
export function FinancePeriodTabs({
  value,
  onValueChange,
  toolbar,
  children,
}: {
  value: FinancePeriod
  onValueChange: (period: FinancePeriod) => void
  toolbar: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        if (isFinancePeriod(next)) onValueChange(next)
      }}
      className="gap-(--density-24)"
    >
      <View className="flex-row flex-wrap items-center gap-(--density-8)">
        <TabsList accessibilityLabel="Period">
          {FINANCE_PERIODS.map((period) => (
            <TabsTrigger key={period.value} value={period.value}>
              {period.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {toolbar}
      </View>
      <TabsContent value={value}>{children}</TabsContent>
    </Tabs>
  )
}

export function FinanceRefreshButton({
  isRefreshing,
  onRefresh,
}: {
  isRefreshing: boolean
  onRefresh: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            accessibilityLabel="Refresh"
            disabled={isRefreshing}
            onPress={onRefresh}
          />
        }
      >
        {isRefreshing ? <Spinner /> : <RefreshCwIcon />}
      </TooltipTrigger>
      <TooltipContent>Refresh</TooltipContent>
    </Tooltip>
  )
}

/** The page menu: other ways to move money, what the page shows, exports. */
export function FinancePageMenu({
  isComparing,
  onComparingChange,
  onAction,
}: {
  isComparing: boolean
  onComparingChange: (isComparing: boolean) => void
  onAction: (action: FinancePageAction) => void
}) {
  return (
    <>
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={() => onAction("transfer")}>
          <ArrowLeftRightIcon />
          Transfer between accounts
        </DropdownMenuItem>
        <DropdownMenuItem onPress={() => onAction("request")}>
          <ReceiptTextIcon />
          Request payment
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuLabel>View</DropdownMenuLabel>
        <DropdownMenuCheckboxItem
          checked={isComparing}
          onCheckedChange={onComparingChange}
        >
          <HistoryIcon />
          Compare with previous period
        </DropdownMenuCheckboxItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={() => onAction("statement")}>
          <FileTextIcon />
          Download statement
        </DropdownMenuItem>
        <DropdownMenuItem onPress={() => onAction("export")}>
          <DownloadIcon />
          Export transactions as CSV
        </DropdownMenuItem>
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem onPress={() => onAction("settings")}>
          <SlidersHorizontalIcon />
          Dashboard settings…
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}

/** Says what just happened, with Undo while it can be taken back. */
export function notifyFinance(message: string, undo?: () => void) {
  toast(message, undo && { action: { label: "Undo", onPress: undo } })
}

/**
 * Where the website's links go: pages of the bank this block doesn't have.
 * Each says so, rather than doing nothing.
 */
export function showFinancePage(page: string) {
  toast(`The ${page} page opens here.`)
}
