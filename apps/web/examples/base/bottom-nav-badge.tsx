"use client"

import * as React from "react"
import {
  BellIcon,
  HomeIcon,
  InboxIcon,
  SearchIcon,
  UserIcon,
} from "lucide-react"

import {
  BottomNav,
  BottomNavItem,
} from "@/styles/base-fabricator/ui/bottom-nav"

const TABS = [
  { label: "Home", icon: <HomeIcon /> },
  { label: "Search", icon: <SearchIcon /> },
  { label: "Inbox", icon: <InboxIcon />, badge: 3 },
  { label: "Activity", icon: <BellIcon />, badge: true },
  { label: "Profile", icon: <UserIcon /> },
]

export function BottomNavBadgeExample() {
  const [active, setActive] = React.useState("Inbox")
  return (
    <BottomNav aria-label="Mail">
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
    </BottomNav>
  )
}
