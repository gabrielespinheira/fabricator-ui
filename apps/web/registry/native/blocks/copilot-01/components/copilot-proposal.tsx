// A change the copilot wants to make to the page, waiting for the person. It
// asks one question and its button says what will happen; answering sends
// { applied: true } back, the page changes, and the card becomes one line.
import * as React from "react"
import { AccessibilityInfo, View } from "react-native"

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
} from "@/registry/native/ui/artifact"
import { Button } from "@/registry/native/ui/button"
import { type ChatComponentPropsOf } from "@/registry/native/ui/chat-component"
import { Text } from "@/registry/native/ui/text"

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

const getAnswer = (applied: boolean) =>
  applied ? "You applied the change" : "You discarded the change"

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
  // The buttons go when they answer, so a screen reader is told what they did.
  const answer = (applied: boolean) => {
    respond?.({ applied })
    AccessibilityInfo.announceForAccessibility(getAnswer(applied))
  }

  if (output) return <Text tone="muted">{getAnswer(output.applied)}</Text>

  return (
    <Artifact {...props} className="gap-(--density-8) p-(--density-16)">
      <ArtifactHeader className="min-h-0 px-0">
        <ArtifactTitle numberOfLines={3}>
          {`${input.summary ?? "Change the tasks"}?`}
        </ArtifactTitle>
      </ArtifactHeader>
      <View className="gap-(--density-6)">
        {changes.map((change) => {
          if (!change?.id || !change.field || !change.to) return null
          const line = describeChange(rows, {
            id: change.id,
            field: change.field,
            to: change.to,
          })
          return (
            <View
              key={change.id}
              accessible
              accessibilityLabel={`${line.title}, from ${line.from} to ${line.to}`}
              className="flex-row items-baseline gap-(--density-16)"
            >
              <Text numberOfLines={1} className="min-w-0 flex-1">
                {line.title}
              </Text>
              <Text tone="muted" numberOfLines={1} className="shrink-0">
                {`to ${line.to}`}
              </Text>
            </View>
          )
        })}
      </View>
      {respond ? (
        <ArtifactFooter className="px-0 pt-(--density-4)">
          <Button size="sm" onPress={() => answer(true)}>
            {getApplyLabel(changes)}
          </Button>
          <Button size="sm" variant="ghost" onPress={() => answer(false)}>
            Discard
          </Button>
        </ArtifactFooter>
      ) : null}
    </Artifact>
  )
}

export const COPILOT_COMPONENTS = [proposeChange.render(ProposalCard)]
