"use client"

import * as React from "react"
import { CalendarIcon, LayoutDashboardIcon, MailIcon } from "lucide-react"

import { Device, DevicePanel } from "@/styles/base-fabricator/ui/device"

const TABS = [
  {
    value: "finance-01",
    title: "Dashboard",
    url: "acme.com/dashboard",
    icon: <LayoutDashboardIcon />,
  },
  { value: "mail-01", title: "Mail", url: "acme.com/mail", icon: <MailIcon /> },
  {
    value: "calendar-app-01",
    title: "Calendar",
    url: "acme.com/calendar",
    icon: <CalendarIcon />,
  },
]

function Screenshot({ name, alt }: { name: string; alt: string }) {
  return (
    <>
      <img
        width={2560}
        height={1440}
        loading="lazy"
        decoding="async"
        src={`/blocks/${name}-light.webp`}
        alt={alt}
        className="block w-full dark:hidden"
      />
      <img
        width={2560}
        height={1440}
        loading="lazy"
        decoding="async"
        src={`/blocks/${name}-dark.webp`}
        alt={alt}
        className="hidden w-full dark:block"
      />
    </>
  )
}

// Tabs in Chrome and Safari, each opening its own page: a DevicePanel per
// tab. Chrome's is controlled, to show the open tab beside it; Safari's
// keeps its own.
export function DeviceTabs() {
  const [value, setValue] = React.useState("finance-01")
  const openTab = TABS.find((tab) => tab.value === value)

  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-32)">
      <div className="flex flex-col gap-(--density-gap-12)">
        <Device
          variant="chrome"
          tabs={TABS}
          value={value}
          onValueChange={setValue}
        >
          {TABS.map((tab) => (
            <DevicePanel key={tab.value} value={tab.value}>
              <Screenshot name={tab.value} alt={`Acme ${tab.title}`} />
            </DevicePanel>
          ))}
        </Device>
        <p className="text-center type-sm text-muted-foreground">
          Showing {openTab?.title}
        </p>
      </div>
      <Device variant="safari" tabs={TABS} defaultValue="mail-01">
        {TABS.map((tab) => (
          <DevicePanel key={tab.value} value={tab.value}>
            <Screenshot name={tab.value} alt={`Acme ${tab.title}`} />
          </DevicePanel>
        ))}
      </Device>
    </div>
  )
}
