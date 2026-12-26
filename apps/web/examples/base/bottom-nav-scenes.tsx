"use client"

import * as React from "react"
import {
  ArchiveIcon,
  CheckIcon,
  FolderIcon,
  HouseIcon,
  InboxIcon,
  MailOpenIcon,
  UserIcon,
} from "lucide-react"

import {
  BottomNav,
  BottomNavAction,
  BottomNavGroup,
  BottomNavItem,
  BottomNavSpacer,
} from "@/styles/base-fabricator/ui/bottom-nav"
import { Button } from "@/styles/base-fabricator/ui/button"

const TABS = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Inbox", icon: <InboxIcon /> },
  { label: "Files", icon: <FolderIcon /> },
  { label: "Profile", icon: <UserIcon /> },
]

export function BottomNavScenesExample() {
  const [active, setActive] = React.useState("Inbox")
  const [selected, setSelected] = React.useState(0)
  const [isSelecting, setIsSelecting] = React.useState(false)
  const finish = () => {
    setIsSelecting(false)
    setSelected(0)
  }
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-(--density-gap-24)">
      <div className="flex gap-(--density-gap-8)">
        <Button
          variant="outline"
          onClick={() => (isSelecting ? finish() : setIsSelecting(true))}
        >
          {isSelecting ? "Cancel" : "Select"}
        </Button>
        {isSelecting && (
          <Button
            variant="outline"
            onClick={() => setSelected((value) => value + 1)}
          >
            Pick one
          </Button>
        )}
      </div>
      <BottomNav aria-label={isSelecting ? "Selection" : "Main"}>
        {isSelecting
          ? [
              <BottomNavAction
                key="done"
                icon={<CheckIcon />}
                label="Done"
                showLabel
                onClick={finish}
              />,
              <BottomNavSpacer key="spacer" />,
              <BottomNavGroup key="actions">
                <BottomNavAction
                  icon={<MailOpenIcon />}
                  label="Mark as read"
                  disabled={selected === 0}
                  onClick={finish}
                />
                <BottomNavAction
                  icon={<ArchiveIcon />}
                  label="Archive"
                  badge={selected}
                  disabled={selected === 0}
                  onClick={finish}
                />
              </BottomNavGroup>,
            ]
          : TABS.map((tab) => (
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
