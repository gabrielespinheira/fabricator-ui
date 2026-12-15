"use client"

import * as React from "react"
import {
  BellIcon,
  CalendarIcon,
  HomeIcon,
  InboxIcon,
  UserIcon,
} from "lucide-react"

import {
  BottomNav,
  BottomNavItem,
  BottomNavSearch,
} from "@/styles/base-fabricator/ui/bottom-nav"

const TABS = [
  { label: "Home", icon: <HomeIcon /> },
  { label: "Inbox", icon: <InboxIcon />, badge: 12 },
  { label: "Calendar", icon: <CalendarIcon /> },
  { label: "Activity", icon: <BellIcon />, badge: true },
  { label: "Profile", icon: <UserIcon /> },
]

export function BottomNavIconsExample() {
  const [active, setActive] = React.useState("Home")
  return (
    <BottomNav aria-label="Planner" labels="never">
      {TABS.map((tab) => (
        <BottomNavItem
          key={tab.label}
          label={tab.label}
          icon={tab.icon}
          badge={tab.badge}
          active={active === tab.label}
          onClick={() => setActive(tab.label)}
        />
      ))}
      <BottomNavSearch label="Search plans" />
    </BottomNav>
  )
}
