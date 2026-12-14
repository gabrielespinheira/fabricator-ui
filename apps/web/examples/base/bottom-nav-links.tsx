"use client"

import * as React from "react"
import { InboxIcon, LibraryIcon, SettingsIcon } from "lucide-react"

import {
  BottomNav,
  BottomNavLink,
} from "@/styles/base-fabricator/ui/bottom-nav"

const PAGES = [
  { href: "#inbox", label: "Inbox", icon: <InboxIcon /> },
  { href: "#library", label: "Shared playlists", icon: <LibraryIcon /> },
  { href: "#settings", label: "Settings", icon: <SettingsIcon /> },
]

export function BottomNavLinksExample() {
  const [page, setPage] = React.useState("#library")
  return (
    <BottomNav aria-label="Library">
      {PAGES.map((item) => (
        <BottomNavLink
          key={item.href}
          href={item.href}
          label={item.label}
          icon={item.icon}
          active={page === item.href}
          onClick={(event) => {
            event.preventDefault()
            setPage(item.href)
          }}
        />
      ))}
    </BottomNav>
  )
}
