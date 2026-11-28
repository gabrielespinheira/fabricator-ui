"use client"

import * as React from "react"
import {
  ChartColumnIcon,
  HouseIcon,
  PlusIcon,
  UserIcon,
} from "@fabricator-ui/icons"

import { AreaChart } from "@/styles/base-fabricator/ui/area-chart"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/styles/base-fabricator/ui/avatar"
import {
  BottomNav,
  BottomNavItem,
} from "@/styles/base-fabricator/ui/bottom-nav"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Delta } from "@/styles/base-fabricator/ui/delta"
import { Device } from "@/styles/base-fabricator/ui/device"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

import {
  CUSTOMERS,
  formatCompactDollars,
  REVENUE,
  REVENUE_CONFIG,
} from "./studio-data"

const TABS = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Reports", icon: <ChartColumnIcon /> },
  { label: "Profile", icon: <UserIcon /> },
]

// The studio's app on a phone: the same components, laid out for a thumb.
export function StudioPhone({ className }: { className?: string }) {
  const [period, setPeriod] = React.useState("year")
  const [tab, setTab] = React.useState("Home")

  return (
    <Device variant="iphone" className={className}>
      <div className="flex h-full flex-col pt-(--device-inset-top) pb-(--device-inset-bottom)">
        <div className="flex items-center justify-between px-4 pt-2">
          <div className="flex flex-col">
            <span className="text-[12px] text-muted-foreground">Northwind</span>
            <span className="text-[22px] leading-tight font-semibold tracking-[-0.01em]">
              Overview
            </span>
          </div>
          <Avatar>
            <AvatarImage src="/avatars/02.png" alt="" />
            <AvatarFallback>NW</AvatarFallback>
          </Avatar>
        </div>
        <div className="px-4 pt-3">
          <Tabs
            value={period}
            onValueChange={(value) => setPeriod(String(value))}
          >
            <TabsList aria-label="Period" className="w-full">
              <TabsTrigger value="month">Month</TabsTrigger>
              <TabsTrigger value="year">Year</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <div className="mx-4 mt-3 flex flex-col gap-1 rounded-(--radius-card) bg-card p-3 shadow-surface-2">
          <span className="text-[12px] text-muted-foreground">Revenue</span>
          <div className="flex items-center gap-2">
            <span className="text-[24px] leading-none font-semibold tabular-nums">
              $48,290
            </span>
            <Delta change={12.4} />
          </div>
          <AreaChart
            data={REVENUE}
            index="month"
            config={REVENUE_CONFIG}
            label="Monthly revenue against the target"
            formatValue={formatCompactDollars}
            minimal
            legend={false}
            className="mt-1 h-20"
          />
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-4 pt-2.5">
          <span id="studio-phone-customers" className="text-[13px] font-medium">
            Top customers
          </span>
          {/* A denser look leaves fewer rows room: the rest scroll and fade. */}
          <ul
            aria-labelledby="studio-phone-customers"
            tabIndex={0}
            className="mt-1 flex min-h-0 flex-1 scroll-fade flex-col overflow-y-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {CUSTOMERS.map((customer) => (
              <li key={customer.name} className="flex items-center gap-3 py-1">
                <Avatar size="sm">
                  <AvatarImage src={`/avatars/${customer.avatar}.png`} alt="" />
                  <AvatarFallback>{customer.name.slice(0, 2)}</AvatarFallback>
                </Avatar>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-medium">
                    {customer.company}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {customer.plan}
                  </span>
                </span>
                <span className="text-[13px] tabular-nums">
                  {customer.amount}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="px-4 pb-2">
          <Button className="w-full">
            <PlusIcon data-icon="inline-start" />
            New report
          </Button>
        </div>
        <BottomNav aria-label="Phone app" className="mb-2 self-center">
          {TABS.map((item) => (
            <BottomNavItem
              key={item.label}
              label={item.label}
              icon={item.icon}
              active={tab === item.label}
              onClick={() => setTab(item.label)}
            />
          ))}
        </BottomNav>
      </div>
    </Device>
  )
}
