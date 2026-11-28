"use client"

import * as React from "react"
import { BellIcon, HouseIcon, InboxIcon, UserIcon } from "@fabricator-ui/icons"

import { cn } from "@/lib/utils"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/styles/base-fabricator/ui/avatar"
import {
  BottomNav,
  BottomNavItem,
} from "@/styles/base-fabricator/ui/bottom-nav"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

const THREADS = [
  {
    name: "Maya Chen",
    preview: "The launch deck is ready for review",
    time: "9:41",
    avatar: "07",
    isUnread: true,
  },
  {
    name: "Leo Martins",
    preview: "Shipped the new onboarding flow",
    time: "9:12",
    avatar: "04",
    isUnread: true,
  },
  {
    name: "Ana Silva",
    preview: "Can we move standup to 10?",
    time: "Yesterday",
    avatar: "01",
    isUnread: false,
  },
  {
    name: "Noah Kim",
    preview: "Invoice #1042 is paid",
    time: "Mon",
    avatar: "10",
    isUnread: false,
  },
]

const TABS = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Inbox", icon: <InboxIcon /> },
  { label: "Profile", icon: <UserIcon /> },
]

// A small phone app drawn with the real components: the same Tabs, Avatar and
// a Bottom Nav that ship for React Native.
export function PhoneApp({ className }: { className?: string }) {
  const [tab, setTab] = React.useState("Inbox")
  const [filter, setFilter] = React.useState("all")

  return (
    <div
      className={cn(
        "rounded-[2.6rem] bg-neutral-950 p-2 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)] ring-1 ring-white/10",
        className
      )}
    >
      <div className="relative flex aspect-[9/19.5] flex-col overflow-hidden rounded-[2.1rem] bg-background text-foreground">
        <div className="flex items-center justify-between px-5 pt-3 text-[11px] font-semibold tabular-nums">
          <span>9:41</span>
          <span
            aria-hidden="true"
            className="h-5 w-20 rounded-full bg-neutral-950"
          />
          <span className="w-7" />
        </div>
        <div className="flex items-center justify-between px-4 pt-4">
          <span className="text-[22px] font-semibold tracking-[-0.01em]">
            Inbox
          </span>
          <span className="flex size-8 items-center justify-center rounded-full bg-hover [&_svg]:size-4">
            <BellIcon aria-hidden="true" />
          </span>
        </div>
        <div className="px-4 pt-3">
          <Tabs
            value={filter}
            onValueChange={(value) => setFilter(String(value))}
          >
            <TabsList aria-label="Messages" className="w-full">
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="unread">Unread</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        <ul className="flex flex-1 flex-col gap-0.5 overflow-hidden px-2 pt-2">
          {THREADS.filter((thread) => filter === "all" || thread.isUnread).map(
            (thread) => (
              <li
                key={thread.name}
                className="flex items-center gap-3 rounded-xl px-2 py-2"
              >
                <Avatar>
                  <AvatarImage src={`/avatars/${thread.avatar}.png`} alt="" />
                  <AvatarFallback>{thread.name.slice(0, 2)}</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center justify-between gap-2 text-[13px] font-medium">
                    {thread.name}
                    <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
                      {thread.time}
                    </span>
                  </span>
                  <span className="truncate text-[12px] text-muted-foreground">
                    {thread.preview}
                  </span>
                </div>
                {thread.isUnread ? (
                  <span className="size-2 shrink-0 rounded-full bg-info">
                    <span className="sr-only">Unread</span>
                  </span>
                ) : null}
              </li>
            )
          )}
        </ul>
        <BottomNav aria-label="Phone app" className="mx-2 mb-2">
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
    </div>
  )
}
