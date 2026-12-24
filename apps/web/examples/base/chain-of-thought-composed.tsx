import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
} from "@/styles/base-fabricator/ui/chain-of-thought"
import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/styles/base-fabricator/ui/reasoning"
import { ToolCall } from "@/styles/base-fabricator/ui/tool-call"

// A chain composed by hand, without a run: the header's words and the steps
// are the app's. It reads its status and times from props.
export function ChainOfThoughtComposed() {
  return (
    <ChainOfThought
      status="success"
      startedAt={0}
      endedAt={134_000}
      defaultOpen
      className="w-full max-w-xl"
    >
      <ChainOfThoughtHeader description="read 2 files, ran 1 command" />
      <ChainOfThoughtContent>
        <Reasoning startedAt={0} endedAt={6200}>
          <ReasoningTrigger />
          <ReasoningContent>
            The draft clears before the upload settles, so a failed upload loses
            it. Keep it until the send succeeds.
          </ReasoningContent>
        </Reasoning>
        <ToolCall
          kind="read"
          status="success"
          title="Read chat-input.tsx"
          tool="Read"
          startedAt={0}
          endedAt={400}
        />
        <ToolCall
          kind="read"
          status="success"
          title="Read use-upload.ts"
          tool="Read"
          startedAt={0}
          endedAt={300}
        />
        <ToolCall
          kind="terminal"
          status="success"
          title="Ran the input tests"
          tool="bun test chat-input"
          result="12 pass"
          startedAt={0}
          endedAt={6100}
        />
      </ChainOfThoughtContent>
    </ChainOfThought>
  )
}
