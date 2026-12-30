"use client"

import * as React from "react"

import { useSaas } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import {
  getBranch,
  getTestLines,
  runCommand,
  type TerminalEntry,
  TEST_COMMAND,
  TEST_TIME,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-commands"

export type SaasTerminalState = ReturnType<typeof useSaasTerminal>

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
