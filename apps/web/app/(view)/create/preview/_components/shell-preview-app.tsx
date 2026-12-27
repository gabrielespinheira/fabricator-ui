"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useQueryStates } from "nuqs"

import {
  loadShellPreviewOptions,
  readShellOptionsMessage,
  SHELL_PREVIEW_READY,
  shellPreviewParsers,
} from "@/app/(app)/(create)/lib/shell-preview"
import { ShellDemo } from "@/app/(view)/app-shell/_components/shell-demo"
import { FrameReady } from "@/app/(view)/view/[style]/[name]/frame-ready"

import {
  getPreviewNavGroups,
  PREVIEW_DOCUMENTS,
  PREVIEW_TABS,
  PREVIEW_USER,
  PREVIEW_WORKSPACES,
} from "./preview-data"
import { PreviewPage } from "./preview-pages"

// The Features page shows the shell's demo in this route, so it doesn't load
// the block. FrameReady is inside: the skeleton stays until the block is there.
const SaasPreview = dynamic(() =>
  import("./saas-preview").then((module) => module.SaasPreview)
)

/**
 * The App Shell on /create, inside the page's iframe. It starts from its address
 * and follows the options the page sends, so a change never reloads it.
 */
export function ShellPreviewApp() {
  const [
    { desktop, panelOpen, panel, status, saas, appShell, ...options },
    setOptions,
  ] = useQueryStates(shellPreviewParsers)
  const groups = React.useMemo(() => getPreviewNavGroups(), [])

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (
        event.source !== window.parent ||
        event.origin !== window.location.origin
      ) {
        return
      }
      const query = readShellOptionsMessage(event.data)
      if (query !== null) void setOptions(loadShellPreviewOptions(query))
    }
    window.addEventListener("message", onMessage)
    window.parent.postMessage(SHELL_PREVIEW_READY, window.location.origin)
    return () => window.removeEventListener("message", onMessage)
  }, [setOptions])

  if (saas) return <SaasPreview hasShell={appShell} />

  return (
    <>
      {/* Lets a frame around this page fade its skeleton (FramePreview). */}
      <FrameReady />
      <ShellDemo
        options={options}
        parts={{ panel, status }}
        desktopRuntime={desktop ?? undefined}
        workspaces={PREVIEW_WORKSPACES}
        user={PREVIEW_USER}
        groups={groups}
        documents={PREVIEW_DOCUMENTS}
        initialTabs={PREVIEW_TABS}
        // On /create the page is what this preview shows, so the panel opens on
        // demand; a page about the panel asks for it open.
        isPanelOpenByDefault={panelOpen}
        renderPage={({ pathname, title }) => (
          <PreviewPage pathname={pathname} title={title} />
        )}
      />
    </>
  )
}
