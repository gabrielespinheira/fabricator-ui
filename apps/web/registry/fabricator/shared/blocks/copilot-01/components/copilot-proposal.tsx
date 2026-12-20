"use client"

import * as React from "react"

import {
  PROPOSE_CHANGE,
  type CopilotProposalInput,
  type CopilotProposalOutput,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-replies"
import {
  describeChange,
  type CopilotTask,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import {
  defineChatComponent,
  type JsonSchemaObject,
} from "@/registry/bases/__base__/lib/chat-component-model"
import {
  Artifact,
  ArtifactDescription,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactTitle,
} from "@/registry/bases/__base__/ui/artifact"
import { Button } from "@/registry/bases/__base__/ui/button"
import type { ChatComponentPropsOf } from "@/registry/bases/__base__/ui/chat-component"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// A change the copilot wants to make to the page, waiting for the person.
// Defined once: the same definition becomes the agent's tool on the server.
// Apply answers the call with { applied: true }, and the page changes.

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
  } as JsonSchemaObject,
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

function ProposalCard(props: ChatComponentPropsOf<typeof proposeChange>) {
  const input = props.input as ProposalInput
  const output = props.output as CopilotProposalOutput | undefined
  const respond = props.respond as
    | ((output: CopilotProposalOutput) => void)
    | undefined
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
  const outcome = output
    ? output.applied
      ? "Applied"
      : "Discarded"
    : undefined

  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <IconPlaceholder
            lucide="ListChecksIcon"
            tabler="IconListCheck"
            hugeicons="CheckListIcon"
            phosphor="ListChecksIcon"
            remixicon="RiListCheck3"
          />
        </ArtifactIcon>
        <ArtifactTitle>{input.summary ?? "Proposed change"}</ArtifactTitle>
        <ArtifactDescription>
          {outcome ??
            `${changes.length} ${changes.length === 1 ? "task" : "tasks"}`}
        </ArtifactDescription>
      </ArtifactHeader>
      <ul
        data-outcome={outcome?.toLowerCase()}
        className="flex flex-col gap-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading) data-[outcome=discarded]:text-muted-foreground"
      >
        {changes.map((change) => {
          if (!change?.id || !change.field || !change.to) return null
          const line = describeChange(rows, {
            id: change.id,
            field: change.field,
            to: change.to,
          })
          return (
            <li
              key={change.id}
              className="flex min-w-0 flex-wrap items-baseline gap-x-(--density-6)"
            >
              <span className="min-w-0 truncate weight-medium">
                {line.title}
              </span>
              <span className="text-muted-foreground">
                <span className="sr-only">from </span>
                {line.from}
                <span aria-hidden="true"> → </span>
                <span className="sr-only"> to </span>
                <span className="text-foreground">{line.to}</span>
              </span>
            </li>
          )
        })}
      </ul>
      {respond && !output ? (
        <ArtifactFooter>
          <Button size="sm" onClick={(event) => answer(event, true)}>
            Apply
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
