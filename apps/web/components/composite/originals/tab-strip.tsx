"use client"

import * as React from "react"

import {
  TabStrip,
  TabStripTab,
  TabStripList,
  useTabStripState,
} from "@/styles/base-fabricator/ui/tab-strip"
export function OriginalTabStrip() {
  const id = React.useId()
  const tabs = useTabStripState({
    defaultState: {
      tabs: ["Inbox", "Mine", "Later"],
      pinned: [],
      recent: ["Inbox"],
      preview: null,
      closed: [],
    },
  })
  return (
    <div className="max-w-full overflow-hidden rounded-xl border bg-sidebar">
      <TabStrip {...tabs.stripProps} panelId={id}>
        <TabStripList aria-label="Saved views">
          {tabs.state.tabs.map((item) => (
            <TabStripTab key={item} value={item}>
              {item}
            </TabStripTab>
          ))}
        </TabStripList>
      </TabStrip>
      <div role="tabpanel" id={id} className="sr-only">
        {tabs.activeId}
      </div>
    </div>
  )
}
