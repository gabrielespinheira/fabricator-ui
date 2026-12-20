"use client"

import { STUDIO_COMPONENTS } from "@/registry/bases/__base__/blocks/studio-01/components/studio-components"
import { runStudio } from "@/registry/bases/__base__/blocks/studio-01/lib/studio-run"
import { useLocalThread } from "@/registry/bases/__base__/hooks/use-local-thread"
import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
} from "@/registry/bases/__base__/ui/app-shell"
import {
  Thread,
  ThreadComposer,
  ThreadEmpty,
  ThreadMessages,
  ThreadPanel,
  ThreadSuggestions,
  ThreadViewport,
} from "@/registry/bases/__base__/ui/thread"

// A creative studio: the showcase for chat components. The agent asks the
// format, makes poster takes to choose from, and renders a launch film with
// versions and notes. A take or a moment in the film goes back as a chip in
// the composer. The film opens beside the transcript on wide screens and
// docks above the composer while it plays. runStudio stands in for your
// agent, with the studio's components as its tools.

const SUGGESTIONS = [
  "A launch poster, 4 options",
  "Now a launch film",
  "Export the press kit",
]

export default function StudioPage() {
  const thread = useLocalThread({ run: runStudio })

  return (
    <AppShell storageKey="studio-01">
      <AppShellMain>
        <AppShellHeader>
          <h1 className="truncate text-(length:--type-base-size) leading-(--type-base-leading) weight-semibold">
            Launch campaign
          </h1>
        </AppShellHeader>
        <AppShellContent className="flex min-h-0 flex-col">
          <Thread
            controller={thread}
            components={STUDIO_COMPONENTS}
            assistant={{ id: "studio", name: "Studio" }}
            className="min-h-0 flex-1"
          >
            <ThreadViewport>
              <ThreadEmpty>
                <p className="font-heading text-(length:--type-h4-size) leading-(--type-h4-leading) weight-semibold">
                  What are we making?
                </p>
                <ThreadSuggestions suggestions={SUGGESTIONS} />
              </ThreadEmpty>
              <ThreadMessages />
            </ThreadViewport>
            <ThreadComposer />
            <ThreadPanel />
          </Thread>
        </AppShellContent>
      </AppShellMain>
    </AppShell>
  )
}
