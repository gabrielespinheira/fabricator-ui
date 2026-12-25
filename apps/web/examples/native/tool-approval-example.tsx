import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  ToolApproval,
  ToolApprovalCode,
  type ToolApprovalDecision,
  ToolApprovalDescription,
  ToolApprovalDetails,
  ToolApprovalParameter,
  type ToolApprovalStatus,
} from "@/registry/native/ui/tool-approval"

function ToolApprovalExample() {
  const [status, setStatus] = React.useState<ToolApprovalStatus>("pending")
  const [decision, setDecision] = React.useState<ToolApprovalDecision>()

  function decide(next: ToolApprovalDecision) {
    setStatus("approving")
    setTimeout(() => {
      setDecision(next)
      setStatus("approved")
    }, 900)
  }

  return (
    <ExampleWrapper>
      <Example title="Ask">
        <View className="gap-3 self-stretch">
          <ToolApproval
            status={status}
            tool="terminal.run"
            decision={decision}
            onApprove={() => decide({ kind: "once" })}
            onAlwaysAllow={(scope) => decide({ kind: "always", scope })}
            onDeny={() => setStatus("denied")}
            onUndo={() => setStatus("pending")}
          >
            <ToolApprovalDescription>
              Runs the project test suite in fabricator-ui. It can read files
              and start processes.
            </ToolApprovalDescription>
            <ToolApprovalDetails>
              <ToolApprovalParameter label="Command">
                <ToolApprovalCode code="bun test tests/a11y.test.tsx" />
              </ToolApprovalParameter>
              <ToolApprovalParameter label="Directory">
                ~/dev/fabricator-ui
              </ToolApprovalParameter>
            </ToolApprovalDetails>
          </ToolApproval>
          {status === "approved" || status === "denied" ? (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onPress={() => {
                setDecision(undefined)
                setStatus("pending")
              }}
            >
              Ask again
            </Button>
          ) : null}
        </View>
      </Example>
      <Example title="High risk">
        <ToolApproval
          status="pending"
          risk="high"
          title="Delete 214 files?"
          tool="terminal.run"
          onApprove={() => {}}
          onDeny={() => {}}
        >
          <ToolApprovalCode code="rm -rf ./dist ./coverage ./.turbo" />
        </ToolApproval>
      </Example>
      <Example title="Queue and composer">
        <View className="gap-3 self-stretch">
          <ToolApproval
            status="pending"
            tool="git.push"
            index={2}
            total={3}
            onApprove={() => {}}
            onApproveAll={() => {}}
            onDeny={() => {}}
          />
          <ToolApproval
            status="pending"
            placement="composer"
            title="Edit 3 files?"
            tool="fs.write"
            scopes={[{ id: "chat", label: "In this chat" }]}
            onApprove={() => {}}
            onAlwaysAllow={() => {}}
            onDeny={() => {}}
          />
        </View>
      </Example>
      <Example title="Waiting, expired and answered">
        <View className="gap-3 self-stretch">
          <ToolApproval
            status="approving"
            tool="web.fetch"
            onApprove={() => {}}
            onAlwaysAllow={() => {}}
            onDeny={() => {}}
          />
          <ToolApproval
            status="expired"
            title="Request expired"
            tool="terminal.run"
            onRetry={() => {}}
          />
          <ToolApproval status="approved" tool="terminal.run" />
          <ToolApproval
            status="approved"
            tool="web.fetch"
            decision={{ kind: "always", scope: "project" }}
            onUndo={() => {}}
          />
          <ToolApproval
            status="approved"
            tool="file.read"
            decision={{ kind: "automatic" }}
          />
          <ToolApproval
            status="denied"
            tool="git.push"
            reason="Push after the tests pass."
          />
        </View>
      </Example>
      <Example title="Deny with a reason">
        <DenyWithReason />
      </Example>
    </ExampleWrapper>
  )
}

function DenyWithReason() {
  const [answer, setAnswer] = React.useState<{
    approved: boolean
    reason?: string
  }>()
  return (
    <View className="gap-3 self-stretch">
      {answer ? (
        <>
          <ToolApproval
            status={answer.approved ? "approved" : "denied"}
            tool="Edit"
            reason={answer.reason}
          />
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            onPress={() => setAnswer(undefined)}
          >
            Ask again
          </Button>
        </>
      ) : (
        <ToolApproval
          status="pending"
          title="Edit src/notes.js?"
          tool="Edit"
          askReason
          onApprove={() => setAnswer({ approved: true })}
          onDeny={(reason) => setAnswer({ approved: false, reason })}
        >
          <ToolApprovalCode language="diff" code={DIFF} />
        </ToolApproval>
      )}
    </View>
  )
}

const DIFF = `+export function removeNote(notes, id) {
+  return notes.filter((note) => note.id !== id);
+}`

export { ToolApprovalExample }
