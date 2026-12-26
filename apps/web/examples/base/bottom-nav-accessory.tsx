"use client"

import * as React from "react"
import {
  HomeIcon,
  LibraryIcon,
  PauseIcon,
  PlayIcon,
  RadioIcon,
} from "lucide-react"

import {
  BottomNav,
  BottomNavAccessory,
  BottomNavItem,
  BottomNavSearch,
} from "@/styles/base-fabricator/ui/bottom-nav"
import { Button } from "@/styles/base-fabricator/ui/button"

const TABS = [
  { label: "Listen", icon: <HomeIcon /> },
  { label: "Radio", icon: <RadioIcon /> },
  { label: "Library", icon: <LibraryIcon /> },
]

export function BottomNavAccessoryExample() {
  const [active, setActive] = React.useState("Listen")
  const [isPlaying, setIsPlaying] = React.useState(true)
  const [isMinimized, setIsMinimized] = React.useState(false)
  return (
    // The bar sits at the bottom, as in an app: minimizing closes its height
    // from the top.
    <div className="flex h-44 w-full max-w-sm flex-col items-center justify-between gap-(--density-gap-24)">
      <Button
        variant="outline"
        onClick={() => setIsMinimized((value) => !value)}
      >
        {isMinimized ? "Expand the bar" : "Minimize the bar"}
      </Button>
      <BottomNav
        aria-label="Music"
        minimized={isMinimized}
        onMinimizedChange={setIsMinimized}
      >
        <BottomNavAccessory>
          <span className="size-8 shrink-0 rounded-full bg-muted" />
          <span className="min-w-0 flex-1 truncate type-sm font-medium">
            Morning Light
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={isPlaying ? "Pause" : "Play"}
            onClick={() => setIsPlaying((value) => !value)}
          >
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </Button>
        </BottomNavAccessory>
        {TABS.map((tab) => (
          <BottomNavItem
            key={tab.label}
            label={tab.label}
            icon={tab.icon}
            active={active === tab.label}
            onClick={() => setActive(tab.label)}
          />
        ))}
        <BottomNavSearch label="Search music" />
      </BottomNav>
    </div>
  )
}
