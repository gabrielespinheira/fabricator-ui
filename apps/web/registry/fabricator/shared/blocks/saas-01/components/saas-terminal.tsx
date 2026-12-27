"use client"

import * as React from "react"
import { cn } from "cn"

import { saasIcons } from "@/registry/bases/__base__/blocks/saas-01/components/saas-icons"
import { SaasWaiting } from "@/registry/bases/__base__/blocks/saas-01/components/saas-loading"
import { SaasIconButton } from "@/registry/bases/__base__/blocks/saas-01/components/saas-parts"
import {
  useSaas,
  useSaasQuery,
} from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  getBranch,
  getTestLines,
  runCommand,
  TERMINAL_PATH,
  type TerminalEntry,
  type TerminalLine,
  TEST_COMMAND,
  TEST_TIME,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-commands"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

const TONES: Record<NonNullable<TerminalLine["tone"]>, string> = {
  success: "text-success-text",
  danger: "text-destructive-text",
  muted: "text-muted-foreground",
}

/** What ran and what it said. It outlives the panel, so closing keeps it. */
export function useSaasTerminal() {
  const { state } = useSaas()
  const branch = getBranch(state.isMerged)
  const nextId = React.useRef(1)
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>())
  const [entries, setEntries] = React.useState<TerminalEntry[]>(() => [
    { id: 0, branch, command: TEST_COMMAND, lines: getTestLines() },
  ])

  React.useEffect(() => {
    const running = timers.current
    return () => running.forEach(clearTimeout)
  }, [])

  const run = (input: string) => {
    const command = input.trim()
    if (command === "clear") {
      setEntries([])
      return
    }
    const id = nextId.current++
    if (command !== TEST_COMMAND) {
      const lines = runCommand(command, state)
      setEntries((current) => [...current, { id, branch, command, lines }])
      return
    }
    setEntries((current) => [...current, { id, branch, command }])
    const timer = setTimeout(() => {
      timers.current.delete(timer)
      setEntries((current) =>
        current.map((entry) =>
          entry.id === id ? { ...entry, lines: getTestLines() } : entry
        )
      )
    }, TEST_TIME)
    timers.current.add(timer)
  }

  return { entries, branch, run }
}

/** A shell in the repository. Every save runs the tests in it. */
export function SaasTerminal({
  terminal: { entries, branch, run },
  onClose,
}: {
  terminal: ReturnType<typeof useSaasTerminal>
  onClose: () => void
}) {
  const { isLoading } = useSaasQuery("files")
  const inputRef = React.useRef<HTMLInputElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [input, setInput] = React.useState("")
  // How many commands back the up arrow has gone; 0 is the line being typed.
  const [back, setBack] = React.useState(0)
  const isRunning = entries.some(({ lines }) => lines === undefined)
  const commands = entries.map(({ command }) => command).filter(Boolean)

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [entries])

  const recall = (step: number) => {
    const next = Math.max(0, Math.min(commands.length, back + step))
    setBack(next)
    setInput(next === 0 ? "" : (commands.at(-next) ?? ""))
  }

  return (
    <section
      aria-label="Terminal"
      className="flex h-full min-h-0 flex-col"
      inert={isLoading}
    >
      <div className="flex h-(--density-40) shrink-0 items-center gap-(--density-gap-8) ps-(--density-16) pe-(--density-8) text-(length:--type-base-size) leading-(--type-base-leading)">
        <h2 className="flex items-center gap-(--density-6) font-medium [&_svg]:size-(--density-icon-16)">
          {saasIcons.terminal}
          Terminal
        </h2>
        <span className="min-w-0 truncate text-muted-foreground">
          {TERMINAL_PATH}
        </span>
        <div className="ms-auto flex shrink-0 items-center gap-(--density-2)">
          <SaasIconButton
            label="Run tests"
            disabled={isRunning}
            focusableWhenDisabled
            onClick={() => run(TEST_COMMAND)}
          >
            {saasIcons.play}
          </SaasIconButton>
          <SaasIconButton
            label="Clear terminal"
            onClick={() => {
              run("clear")
              inputRef.current?.focus()
            }}
          >
            {saasIcons.trash}
          </SaasIconButton>
          <SaasIconButton label="Close terminal" onClick={onClose}>
            {saasIcons.close}
          </SaasIconButton>
        </div>
      </div>
      {isLoading ? (
        <SaasWaiting className="flex min-h-0 flex-1 px-(--density-16) pb-(--density-16)">
          <Skeleton className="w-full flex-1" />
        </SaasWaiting>
      ) : (
        <div
          ref={scrollRef}
          className="min-h-0 flex-1 cursor-text overflow-y-auto overscroll-contain px-(--density-16) pb-(--density-12) font-mono text-(length:--type-sm-size) leading-(--type-base-leading)"
          // Anywhere in a terminal types into it, unless text was selected.
          onClick={() => {
            if (window.getSelection()?.isCollapsed) inputRef.current?.focus()
          }}
        >
          <div role="log" aria-label="Terminal output">
            {entries.map(({ id, command, lines, branch: at }) => (
              <div key={id} className="pb-(--density-8)">
                <div className="flex flex-wrap">
                  <Prompt branch={at} />
                  <span className="min-w-0 break-words">{command}</span>
                </div>
                {lines ? (
                  lines.map((line, index) => <Line key={index} {...line} />)
                ) : (
                  <p className="flex items-center gap-(--density-6) text-muted-foreground">
                    <Spinner className="size-(--density-icon-12)" />
                    Running 212 tests
                  </p>
                )}
              </div>
            ))}
          </div>
          <form
            className="flex"
            onSubmit={(event) => {
              event.preventDefault()
              run(input)
              setInput("")
              setBack(0)
            }}
          >
            <Prompt branch={branch} />
            <input
              ref={inputRef}
              aria-label="Command"
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="send"
              placeholder="Type help"
              className="min-w-0 flex-1 bg-transparent caret-primary-mark outline-none placeholder:text-muted-foreground max-md:text-base"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return
                event.preventDefault()
                recall(event.key === "ArrowUp" ? 1 : -1)
              }}
            />
          </form>
        </div>
      )}
    </section>
  )
}

function Prompt({ branch }: { branch: string }) {
  return (
    <span className="shrink-0 pe-[1ch]">
      <span className="text-muted-foreground">{branch}</span>{" "}
      <span aria-hidden className="text-success-text">
        ❯
      </span>
    </span>
  )
}

function Line({ text, tone, mark }: TerminalLine) {
  return (
    <p
      className={cn(
        "min-h-(--type-base-leading) break-words whitespace-pre-wrap",
        !mark && tone && TONES[tone]
      )}
    >
      {mark && <span className={tone && TONES[tone]}>{mark} </span>}
      {text}
    </p>
  )
}
