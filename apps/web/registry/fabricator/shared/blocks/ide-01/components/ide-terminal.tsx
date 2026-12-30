"use client"

import * as React from "react"
import { cn } from "cn"

import { useIdeContext } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import type { IdeLine } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-commands"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"

const TONES: Record<NonNullable<IdeLine["tone"]>, string> = {
  success: "text-success-text",
  danger: "text-destructive-text",
  muted: "text-muted-foreground",
}

/** A shell in the project. It answers from the same files as the editors. */
export function IdeTerminal() {
  const { entries, project, runLine } = useIdeContext()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [input, setInput] = React.useState("")
  // How many commands back the up arrow has gone; 0 is the line being typed.
  const [back, setBack] = React.useState(0)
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
    <div
      ref={scrollRef}
      className="min-h-0 flex-1 cursor-text overflow-y-auto overscroll-contain px-(--density-16) pb-(--density-12) font-mono type-code"
      // Anywhere in a terminal types into it, unless text was selected.
      onClick={() => {
        if (window.getSelection()?.isCollapsed) inputRef.current?.focus()
      }}
    >
      <div role="log" aria-label="Terminal output">
        {entries.map(({ id, command, lines }) => (
          <div key={id} className="pb-(--density-8)">
            <div className="flex">
              <Prompt />
              <span className="min-w-0 break-words">{command}</span>
            </div>
            {lines?.map((line, index) => <Line key={index} {...line} />) ?? (
              <Spinner className="my-(--density-4) size-(--density-icon-12)" />
            )}
          </div>
        ))}
      </div>
      <form
        className="flex"
        onSubmit={(event) => {
          event.preventDefault()
          if (input.trim()) void runLine(input)
          setInput("")
          setBack(0)
        }}
      >
        <Prompt branch={project?.branch} />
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
  )
}

function Prompt({ branch }: { branch?: string }) {
  return (
    <span className="shrink-0 pe-[1ch]">
      {branch && <span className="text-muted-foreground">{branch} </span>}
      <span aria-hidden className="text-success-text">
        ❯
      </span>
    </span>
  )
}

function Line({ text, tone, mark }: IdeLine) {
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
