import {
  Reasoning,
  ReasoningContent,
  ReasoningTrigger,
} from "@/styles/base-fabricator/ui/reasoning"

export function ReasoningStates() {
  return (
    <div className="flex w-full max-w-md flex-col">
      <Reasoning streaming>
        <ReasoningTrigger />
        <ReasoningContent>
          The test fails because the fixture's clock starts at zero,
        </ReasoningContent>
      </Reasoning>
      <Reasoning startedAt={0} endedAt={8200}>
        <ReasoningTrigger />
        <ReasoningContent>
          The test fails because the fixture's clock starts at zero, so the
          duration reads 0s. Stamp `startedAt` from the first event instead.
        </ReasoningContent>
      </Reasoning>
      <Reasoning duration={134_000}>
        <ReasoningTrigger />
        <ReasoningContent>
          The test fails because the fixture's clock starts at zero, so the
          duration reads 0s. Stamp `startedAt` from the first event instead.
        </ReasoningContent>
      </Reasoning>
      <Reasoning visibility="hidden" startedAt={0} endedAt={4000} />
      <Reasoning visibility="hidden" />
      <Reasoning>
        <ReasoningTrigger />
        <ReasoningContent>
          The test fails because the fixture's clock starts at zero, so the
          duration reads 0s. Stamp `startedAt` from the first event instead.
        </ReasoningContent>
      </Reasoning>
      <Reasoning status="cancelled" startedAt={0} endedAt={2100}>
        <ReasoningTrigger />
        <ReasoningContent>
          The test fails because the fixture's clock
        </ReasoningContent>
      </Reasoning>
    </div>
  )
}
