"use client"

import * as React from "react"
import { BellIcon, HomeIcon, LibraryIcon, UserIcon } from "lucide-react"

import {
  BottomNav,
  BottomNavItem,
  BottomNavSearch,
} from "@/styles/base-fabricator/ui/bottom-nav"

const TABS = [
  { label: "Home", icon: <HomeIcon /> },
  { label: "Library", icon: <LibraryIcon /> },
  { label: "Activity", icon: <BellIcon /> },
  { label: "Profile", icon: <UserIcon /> },
]

export function BottomNavDemo() {
  const [active, setActive] = React.useState("Home")
  return (
    <div className="w-full max-w-sm">
      <BottomNav aria-label="App">
        {TABS.map((tab) => (
          <BottomNavItem
            key={tab.label}
            label={tab.label}
            icon={tab.icon}
            active={active === tab.label}
            onClick={() => setActive(tab.label)}
          />
        ))}
        <BottomNavSearch placeholder="Search the library" />
      </BottomNav>
    </div>
  )
}
