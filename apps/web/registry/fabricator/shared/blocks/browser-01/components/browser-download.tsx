"use client"

import * as React from "react"

import { browserIcons } from "@/registry/bases/__base__/blocks/browser-01/components/browser-icons"
import { useBrowserContext } from "@/registry/bases/__base__/blocks/browser-01/hooks/use-browser"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  MorphIsland,
  MorphIslandContent,
} from "@/registry/bases/__base__/ui/morph-island"

/** How long a finished one stays to be seen. */
const DONE_FOR = 2600

/** The file on its way: how far it is, that it's here, or that it isn't. */
export function BrowserDownloadIsland() {
  const { dismissDownload, download, startDownload } = useBrowserContext()
  const status = download?.status
  const dismiss = React.useEffectEvent(dismissDownload)
  React.useEffect(() => {
    if (status !== "done") return
    const timer = setTimeout(() => dismiss(), DONE_FOR)
    return () => clearTimeout(timer)
  }, [status])
  // Drawn once there has been one, so its last state can leave.
  const [last, setLast] = React.useState(download)
  if (download && download !== last) setLast(download)
  if (!last) return null
  const percent = Math.round(last.progress * 100)
  return (
    <div className="flex justify-center">
      <MorphIsland value={status ?? "idle"} className="max-w-full">
        <MorphIslandContent value="idle" />
        <MorphIslandContent value="loading" className="w-56">
          {browserIcons.download}
          <span className="min-w-0 flex-1 truncate">{last.name}</span>
          <span className="font-medium tabular-nums">{percent}%</span>
        </MorphIslandContent>
        <MorphIslandContent value="done">
          <span className="text-success-text">{browserIcons.done}</span>
          Downloaded
        </MorphIslandContent>
        <MorphIslandContent value="failed" className="w-56">
          <span className="min-w-0 flex-1">Didn’t download</span>
          <Button
            size="xs"
            variant="secondary"
            onClick={() => startDownload(last.address)}
          >
            Retry
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Dismiss"
            onClick={dismissDownload}
          >
            {browserIcons.close}
          </Button>
        </MorphIslandContent>
      </MorphIsland>
    </div>
  )
}
