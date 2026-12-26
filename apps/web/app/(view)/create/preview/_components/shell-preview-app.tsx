"use client"

import * as React from "react"
import { useQueryStates } from "nuqs"

import {
  AppShell,
  AppShellContent,
  AppShellMain,
} from "@/styles/base-fabricator/ui/app-shell"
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

/**
 * The App Shell on /create, inside the page's iframe. It starts from its address
 * and follows the options the page sends, so a change never reloads it.
 */
export function ShellPreviewApp() {
  const [
    { desktop, panelOpen, panel, status, appShell, ...options },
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

  if (!appShell) {
    return (
      <>
        <FrameReady />
        {/* The page reads the shell it's in, so it keeps one with no sidebar,
            header or bar, which draws nothing of its own. */}
        <AppShell storage={null}>
          <AppShellMain>
            <AppShellContent size="md">
              <PreviewPage pathname="/" title="Overview" />
            </AppShellContent>
          </AppShellMain>
        </AppShell>
      </>
    )
  }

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
