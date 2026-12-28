"use client"

import * as React from "react"

import {
  type CopilotProposalInput,
  type CopilotProposalOutput,
  PROPOSE_CHANGE,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-replies"
import {
  type CopilotChange,
  type CopilotTask,
  describeChange,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import {
  defineChatComponent,
  type JsonSchemaObject,
} from "@/registry/bases/__base__/lib/chat-component-model"
import {
  Artifact,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactTitle,
} from "@/registry/bases/__base__/ui/artifact"
import { Button } from "@/registry/bases/__base__/ui/button"
import type { ChatComponentPropsOf } from "@/registry/bases/__base__/ui/chat-component"

// A change the copilot wants to make to the page, waiting for the person.
// Defined once: the same definition becomes the agent's tool on the server.
// It asks one question and its button says what will happen; answering sends
// { applied: true } back, the page changes, and the card becomes one line.

type ProposalInput = Partial<CopilotProposalInput>

// The input is JSON Schema, which a model reads; it types as a plain record,
// so the renderer reads it through ProposalInput.
export const proposeChange = defineChatComponent({
  name: PROPOSE_CHANGE,
  title: "Proposed change",
  description:
    "Propose changes to the tasks on the page. The person applies or discards them; wait for their answer before saying it's done.",
  input: {
    type: "object",
    properties: {
      summary: { type: "string", description: "What the change does." },
      changes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            field: { type: "string", enum: ["owner", "due"] },
            to: { type: "string" },
          },
          required: ["id", "field", "to"],
        },
      },
    },
    required: ["summary", "changes"],
  },
  mode: "ask",
  text: ({ input, output }) => {
    const { summary } = input as ProposalInput
    const result = output as CopilotProposalOutput | undefined
    if (!result) return summary ?? "Proposing a change"
    return result.applied ? `Applied: ${summary}` : "Discarded the change"
  },
  modelOutput: ({ output }) =>
    (output as CopilotProposalOutput).applied
      ? "The person applied the change."
      : "The person discarded the change.",
})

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

/** What pressing the button does: "Move both", "Apply all 3". */
function getApplyLabel(changes: readonly Partial<CopilotChange>[]) {
  const verb = changes.every((change) => change.field === "owner")
    ? "Move"
    : "Apply"
  if (changes.length === 1) return `${verb} it`
  return changes.length === 2 ? `${verb} both` : `${verb} all ${changes.length}`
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
