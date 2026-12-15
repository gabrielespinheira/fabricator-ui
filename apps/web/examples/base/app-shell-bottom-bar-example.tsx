"use client"

import * as React from "react"

import {
  ArrowLeftIcon,
  FolderIcon,
  HomeIcon,
  ShareIcon,
  StarIcon,
} from "@/lib/site-icons"
import {
  AppShell,
  AppShellBottomBar,
  AppShellBottomNav,
  AppShellBottomNavItem,
  AppShellContent,
  AppShellMain,
} from "@/styles/base-fabricator/ui/app-shell"
import {
  BottomNavAction,
  BottomNavGroup,
  BottomNavSpacer,
} from "@/styles/base-fabricator/ui/bottom-nav"
import { Button } from "@/styles/base-fabricator/ui/button"

export function AppShellBottomBarExample() {
  const [isOpen, setIsOpen] = React.useState(false)
  return (
    <AppShell className="mx-auto max-w-sm" storage={null}>
      <AppShellMain>
        <AppShellContent className="p-4">
          {isOpen ? (
            <p>Q4 launch: the page's own bar takes the tabs' place.</p>
          ) : (
            <Button variant="outline" onClick={() => setIsOpen(true)}>
              Open Q4 launch
            </Button>
          )}
        </AppShellContent>
        <AppShellBottomNav aria-label="Workspace">
          <AppShellBottomNavItem href="#" icon={HomeIcon} label="Home" />
          <AppShellBottomNavItem
            href="#"
            icon={FolderIcon}
            label="Projects"
            isActive
          />
        </AppShellBottomNav>
        {isOpen && (
          <AppShellBottomBar>
            <BottomNavAction
              icon={<ArrowLeftIcon />}
              label="Back"
              onClick={() => setIsOpen(false)}
            />
            <BottomNavSpacer />
            <BottomNavGroup>
              <BottomNavAction icon={<StarIcon />} label="Favourite" />
              <BottomNavAction icon={<ShareIcon />} label="Share" />
            </BottomNavGroup>
          </AppShellBottomBar>
        )}
      </AppShellMain>
    </AppShell>
  )
}
