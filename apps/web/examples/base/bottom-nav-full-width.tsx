"use client"

import * as React from "react"
import { CalendarIcon, MessageCircleIcon, SettingsIcon } from "lucide-react"

import {
  BottomNav,
  BottomNavItem,
} from "@/styles/base-fabricator/ui/bottom-nav"

const TABS = [
  { label: "Messages", icon: <MessageCircleIcon /> },
  { label: "Calendar", icon: <CalendarIcon /> },
  { label: "Settings", icon: <SettingsIcon /> },
]

export function BottomNavFullWidthExample() {
  const [active, setActive] = React.useState("Messages")
  return (
    <div className="w-full max-w-sm">
      <BottomNav aria-label="Workspace" className="w-full justify-around">
        {TABS.map((tab) => (
          <BottomNavItem
            key={tab.label}
            label={tab.label}
            icon={tab.icon}
            active={active === tab.label}
            onClick={() => setActive(tab.label)}
          />
        ))}
      </BottomNav>
    </div>
  )
}
