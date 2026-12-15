"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { FileDiff } from "@/styles/base-fabricator/ui/file-diff"
import {
  TestResults,
  type TestSuiteData,
} from "@/styles/base-fabricator/ui/test-results"
import {
  ToolCall,
  ToolCallApproval,
  ToolCallChildren,
  ToolCallGroup,
  ToolCallOutput,
  ToolCallPhrase,
  ToolCallResult,
  ToolCallTarget,
  ToolCallText,
} from "@/styles/base-fabricator/ui/tool-call"

// One agent turn, played on a clock: it thinks, reads, edits a file, runs the
// tests, asks a sub-agent to review, then waits for permission to push.
const TICK = 600

const THOUGHT =
  "The composer drops the draft when an upload fails. The attachment state lives in chat-input.tsx and the retry path never restores the text, so I'll keep the draft in a ref, restore it on failure, then run the input tests and ask for a review before pushing."

const READS = [
  { path: "registry/ui/chat-input.tsx", at: 8 },
  { path: "registry/ui/attachment.tsx", at: 9 },
  { path: "lib/chat-input-model.ts", at: 10 },
]

const PATCH = [
  "@@ -88,6 +88,9 @@ function ChatInput({",
  "   const [draft, setDraft] = React.useState(defaultValue)",
  "+  const draftRef = React.useRef(draft)",
  "+  draftRef.current = draft",
  " ",
  "   async function upload(files: File[]) {",
  '-    setDraft("")',
  "+    const kept = draftRef.current",
  "     try {",
  "       await onUpload?.(files)",
  "+    } catch {",
  "+      setDraft(kept)",
].join("\n")

const OUTPUT = [
  "$ bun test chat-input",
  "bun test v1.3.4",
  "",
  "registry/ui/chat-input.test.tsx:",
  "✓ sends on Enter [14ms]",
  "✓ keeps the draft while uploading [22ms]",
  "✓ restores the draft after a failed upload [31ms]",
  "✓ clears after send [9ms]",
  "",
  " 12 pass",
  " 0 fail",
]

const SUITES: TestSuiteData[] = [
  {
    name: "Chat Input",
    tests: [
      "sends on Enter",
      "keeps the draft while uploading",
      "restores the draft after a failed upload",
      "clears after send",
      ...Array.from(
        { length: 8 },
        (_, index) => `attachment case ${index + 1}`
      ),
    ].map((name, index) => ({ name, status: "passed", duration: 9 + index })),
  },
]

const REVIEW = [
  { kind: "read", path: "registry/ui/chat-input.tsx", at: 24 },
  { kind: "search", query: "setDraft(", at: 25 },
  { kind: "read", path: "registry/ui/chat-input.test.tsx", at: 26 },
] as const

const PHASES = {
  thought: 6,
  reads: 7,
  edit: 11,
  edited: 13,
  tests: 13,
  tested: 13 + OUTPUT.length,
  review: 23,
  reviewed: 28,
  push: 28,
} as const

export function ToolCallDemo() {
  const [run, setRun] = React.useState(0)
  const [tick, setTick] = React.useState(0)
  const [base, setBase] = React.useState<number>()
  const [answer, setAnswer] = React.useState<{
    decision: "allow" | "deny"
    at: number
  }>()

  React.useEffect(() => {
    setBase(Date.now())
    setTick(0)
    setAnswer(undefined)
    const timer = window.setInterval(() => {
      setTick((value) => value + 1)
    }, TICK)
    return () => window.clearInterval(timer)
  }, [run])

  // Past the push the clock only runs on once the person answered.
  const now = answer ? tick : Math.min(tick, PHASES.push)
  const at = (value: number) =>
    base === undefined ? undefined : base + value * TICK
  const ended = (value: number) => (now >= value ? at(value) : undefined)

  const thoughtWords = THOUGHT.split(" ")
  const thinking = now < PHASES.thought
  const shownThought = thinking
    ? thoughtWords
        .slice(0, Math.ceil(((now + 1) / PHASES.thought) * thoughtWords.length))
        .join(" ")
    : THOUGHT

  const pushStarted = answer?.decision === "allow" ? answer.at : undefined
  const pushDone = pushStarted !== undefined && now >= pushStarted + 3

  return (
    <div className="flex w-full max-w-xl flex-col gap-1">
      <ToolCall
        key={`thought-${run}`}
        kind="thinking"
        status={thinking ? "running" : "success"}
        title={thinking ? "Thinking" : "Thought for 4s"}
      >
        <ToolCallText streaming={thinking}>
          <p>{shownThought}</p>
        </ToolCallText>
      </ToolCall>

      {now >= PHASES.reads ? (
        <ToolCallGroup key={`reads-${run}`}>
          {READS.map((read) => (
            <ToolCall
              key={read.path}
              kind="read"
              status={now >= read.at ? "success" : "running"}
              title={
                <ToolCallPhrase
                  verb={now >= read.at ? "Read" : "Reading"}
                  target={<ToolCallTarget kind="file" value={read.path} />}
                />
              }
              startedAt={at(read.at - 1)}
              endedAt={ended(read.at)}
            />
          ))}
          <ToolCall
            kind="search"
            status={now >= PHASES.edit - 1 ? "success" : "running"}
            title={
              <ToolCallPhrase
                verb={now >= PHASES.edit - 1 ? "Searched for" : "Searching for"}
                target={<ToolCallTarget kind="quote" value="onUpload" />}
                suffix="4 results"
              />
            }
            startedAt={at(PHASES.edit - 2)}
            endedAt={ended(PHASES.edit - 1)}
          />
        </ToolCallGroup>
      ) : null}

      {now >= PHASES.edit ? (
        <ToolCall
          key={`edit-${run}`}
          kind="edit"
          status={now >= PHASES.edited ? "success" : "running"}
          title={
            <ToolCallPhrase
              verb={now >= PHASES.edited ? "Edited" : "Editing"}
              target={
                <ToolCallTarget
                  kind="file"
                  value="registry/ui/chat-input.tsx"
                />
              }
            />
          }
          startedAt={at(PHASES.edit)}
          endedAt={ended(PHASES.edited)}
          collapseOnComplete={false}
        >
          {now >= PHASES.edited ? (
            <FileDiff
              path="registry/ui/chat-input.tsx"
              patch={PATCH}
              defaultOpen={false}
            />
          ) : null}
        </ToolCall>
      ) : null}

      {now >= PHASES.tests ? (
        <ToolCall
          key={`tests-${run}`}
          kind="terminal"
          status={now >= PHASES.tested ? "success" : "running"}
          title={
            now >= PHASES.tested
              ? "Ran the input tests"
              : "Running the input tests"
          }
          tool="bun test"
          startedAt={at(PHASES.tests)}
          endedAt={ended(PHASES.tested)}
          collapseOnComplete={false}
        >
          {now >= PHASES.tested ? (
            <TestResults suites={SUITES} duration={412} defaultOpen={false} />
          ) : (
            <ToolCallOutput
              output={OUTPUT.slice(0, now - PHASES.tests).join("\n")}
            />
          )}
        </ToolCall>
      ) : null}

      {now >= PHASES.review ? (
        <ToolCall
          key={`review-${run}`}
          kind="agent"
          status={now >= PHASES.reviewed ? "success" : "running"}
          title={
            now >= PHASES.reviewed
              ? "Review agent approved the change"
              : "Review agent is checking the change"
          }
          tool="reviewer"
          startedAt={at(PHASES.review)}
          endedAt={ended(PHASES.reviewed)}
        >
          <ToolCallChildren>
            {REVIEW.filter((step) => now >= step.at - 1).map((step) => (
              <ToolCall
                key={step.at}
                kind={step.kind}
                status={now >= step.at ? "success" : "running"}
                title={
                  step.kind === "read" ? (
                    <ToolCallPhrase
                      verb={now >= step.at ? "Read" : "Reading"}
                      target={<ToolCallTarget kind="file" value={step.path} />}
                    />
                  ) : (
                    <ToolCallPhrase
                      verb={now >= step.at ? "Searched for" : "Searching for"}
                      target={
                        <ToolCallTarget kind="quote" value={step.query} />
                      }
                    />
                  )
                }
              />
            ))}
          </ToolCallChildren>
          {now >= PHASES.reviewed ? (
            <ToolCallText>
              <p>
                The draft survives a failed upload and the new test covers it.
                No other caller clears the draft.
              </p>
            </ToolCallText>
          ) : null}
        </ToolCall>
      ) : null}

      {now >= PHASES.push ? (
        <ToolCall
          key={`push-${run}`}
          kind="terminal"
          status={
            answer?.decision === "deny"
              ? "cancelled"
              : pushDone
                ? "success"
                : answer
                  ? "running"
                  : "pending"
          }
          approval={
            answer === undefined
              ? "requested"
              : answer.decision === "allow"
                ? "approved"
                : "denied"
          }
          title={
            <ToolCallPhrase
              verb={pushDone ? "Ran" : answer ? "Running" : "Wants to run"}
              target={
                <ToolCallTarget kind="code" value="git push origin fix/draft" />
              }
            />
          }
          startedAt={pushStarted === undefined ? undefined : at(pushStarted)}
          endedAt={pushDone ? at(pushStarted + 3) : undefined}
        >
          {answer === undefined ? (
            <ToolCallApproval
              onApprove={() => setAnswer({ decision: "allow", at: tick })}
              onAlwaysAllow={() => setAnswer({ decision: "allow", at: tick })}
              onDeny={() => setAnswer({ decision: "deny", at: tick })}
            >
              Push <code className="font-mono">fix/draft</code> to origin?
            </ToolCallApproval>
          ) : pushDone ? (
            <ToolCallOutput
              output={[
                "To github.com:fabricator/ui.git",
                " * [new branch]      fix/draft -> fix/draft",
              ].join("\n")}
            />
          ) : (
            <ToolCallOutput output="" />
          )}
        </ToolCall>
      ) : null}

      {pushDone || answer?.decision === "deny" ? (
        <p className="pt-2 text-muted-foreground">
          {answer?.decision === "deny" ? (
            "Left the branch local. Push it when you're ready."
          ) : (
            <>
              Fixed: the draft now survives a failed upload.{" "}
              <ToolCallResult tone="success">12 tests pass</ToolCallResult>.
            </>
          )}
        </p>
      ) : null}

      <Button
        variant="outline"
        size="sm"
        className="mt-3 self-start"
        onClick={() => setRun((value) => value + 1)}
      >
        Replay
      </Button>
    </div>
  )
}
