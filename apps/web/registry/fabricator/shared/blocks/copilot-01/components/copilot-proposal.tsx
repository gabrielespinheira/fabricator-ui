"use client"

import * as React from "react"

import {
  getApplyLabel,
  type ProposalInput,
  proposeChange,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-proposal-model"
import { type CopilotProposalOutput } from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-replies"
import {
  type CopilotTask,
  describeChange,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import {
  Artifact,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactTitle,
} from "@/registry/bases/__base__/ui/artifact"
import { Button } from "@/registry/bases/__base__/ui/button"
import type { ChatComponentPropsOf } from "@/registry/bases/__base__/ui/chat-component"

// A change the copilot wants to make to the page, waiting for the person. It
// asks one question and its button says what will happen; answering sends
// { applied: true } back, the page changes, and the card becomes one line.

const CopilotTasksContext = React.createContext<readonly CopilotTask[]>([])

/** The rows a proposal describes its changes against. */
export function CopilotTasksProvider({
  tasks,
  children,
}: {
  tasks: readonly CopilotTask[]
  children: React.ReactNode
}) {
  return <CopilotTasksContext value={tasks}>{children}</CopilotTasksContext>
}

function ProposalCard(props: ChatComponentPropsOf<typeof proposeChange>) {
  const input = props.input as ProposalInput
  const output = props.output as CopilotProposalOutput | undefined
  const respond = props.respond as
    ((output: CopilotProposalOutput) => void) | undefined
  const tasks = React.use(CopilotTasksContext)
  // Describe against the page as it was proposed: once applied, the rows
  // already show the new owners.
  const [rows] = React.useState(tasks)
  const changes = input.changes ?? []
  // Answering removes the buttons; a keyboard picks up in the composer.
  const answer = (event: React.MouseEvent<HTMLElement>, applied: boolean) => {
    const thread = event.currentTarget.closest("[data-slot=thread]")
    respond?.({ applied })
    requestAnimationFrame(() => {
      const active = document.activeElement
      if (active && active !== document.body) return
      thread
        ?.querySelector<HTMLElement>("[data-slot=thread-composer] textarea")
        ?.focus()
    })
  }
  const summary = input.summary ?? "Change the tasks"

  if (output) {
    return (
      <p className="text-(length:--type-base-size) leading-(--type-base-leading) text-muted-foreground">
        {output.applied ? "You applied the change" : "You discarded the change"}
      </p>
    )
  }

  return (
    <Artifact {...props} className="p-(--density-16)">
      <ArtifactHeader className="min-h-0 px-0">
        <ArtifactTitle className="whitespace-normal">{summary}?</ArtifactTitle>
      </ArtifactHeader>
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-(--density-16) gap-y-(--density-6)">
        {changes.map((change) => {
          if (!change?.id || !change.field || !change.to) return null
          const line = describeChange(rows, {
            id: change.id,
            field: change.field,
            to: change.to,
          })
          return (
            <React.Fragment key={change.id}>
              <dt className="truncate">{line.title}</dt>
              <dd className="text-muted-foreground">
                <span className="sr-only">from {line.from} </span>
                to {line.to}
              </dd>
            </React.Fragment>
          )
        })}
      </dl>
      {respond ? (
        <ArtifactFooter className="px-0 pt-(--density-4)">
          <Button size="sm" onClick={(event) => answer(event, true)}>
            {getApplyLabel(changes)}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={(event) => answer(event, false)}
          >
            Discard
          </Button>
        </ArtifactFooter>
      ) : null}
    </Artifact>
  )
}

export const COPILOT_COMPONENTS = [proposeChange.render(ProposalCard)]
