"use client"

import * as React from "react"
import { FileTextIcon, HashIcon, UserIcon } from "lucide-react"

import {
  Command,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandItemContent,
  CommandItemDescription,
  CommandItemIcon,
  CommandItemTitle,
  CommandList,
  CommandLoading,
} from "@/styles/base-fabricator/ui/command"

type Result = {
  id: string
  kind: "Docs" | "People" | "Channels"
  title: string
  detail: string
}

const INDEX: Result[] = [
  {
    id: "1",
    kind: "Docs",
    title: "Release checklist",
    detail: "Docs · Updated yesterday",
  },
  {
    id: "2",
    kind: "Docs",
    title: "Design review notes",
    detail: "Docs · Updated Monday",
  },
  {
    id: "3",
    kind: "Docs",
    title: "Quarterly report",
    detail: "Docs · Updated in March",
  },
  { id: "4", kind: "People", title: "Pranathi Peri", detail: "Design" },
  { id: "5", kind: "People", title: "Max Leiter", detail: "Engineering" },
  { id: "6", kind: "Channels", title: "design-reviews", detail: "48 members" },
  { id: "7", kind: "Channels", title: "releases", detail: "112 members" },
]

const ICONS = { Docs: FileTextIcon, People: UserIcon, Channels: HashIcon }

// Stands in for a server search: answers after a short wait.
function search(query: string, signal: AbortSignal) {
  return new Promise<Result[]>((resolve, reject) => {
    const timer = setTimeout(() => {
      const words = query.toLowerCase()
      resolve(
        INDEX.filter((item) =>
          `${item.title} ${item.detail}`.toLowerCase().includes(words)
        )
      )
    }, 700)
    signal.addEventListener("abort", () => {
      clearTimeout(timer)
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new DOMException("Aborted", "AbortError")
      )
    })
  })
}

export function CommandAsync() {
  const [query, setQuery] = React.useState("")
  const [results, setResults] = React.useState<Result[]>([])
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!query.trim()) {
      setResults([])
      setLoading(false)
      return
    }
    const controller = new AbortController()
    setLoading(true)
    search(query, controller.signal)
      .then((next) => {
        setResults(next)
        setLoading(false)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [query])

  const groups = (["Docs", "People", "Channels"] as const)
    .map((kind) => ({
      kind,
      items: results.filter((item) => item.kind === kind),
    }))
    .filter((group) => group.items.length > 0)

  return (
    <Command
      shouldFilter={false}
      loading={loading}
      label="Search the workspace"
      className="max-w-xl shadow-surface-3"
    >
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder="Search docs, people and channels..."
      />
      <CommandList>
        <CommandLoading rows={3} />
        {query.trim() ? (
          <CommandEmpty
            description={`Nothing in docs, people or channels matches "${query}".`}
          >
            No results
          </CommandEmpty>
        ) : (
          <CommandEmpty
            description="Try release, design or a teammate's name."
            icon={null}
          >
            Start typing to search
          </CommandEmpty>
        )}
        {loading
          ? null
          : groups.map((group) => (
              <CommandGroup key={group.kind} heading={group.kind}>
                {group.items.map((item) => {
                  const Icon = ICONS[item.kind]
                  return (
                    <CommandItem key={item.id} value={item.id}>
                      <CommandItemIcon>
                        <Icon />
                      </CommandItemIcon>
                      <CommandItemContent>
                        <CommandItemTitle>{item.title}</CommandItemTitle>
                        <CommandItemDescription>
                          {item.detail}
                        </CommandItemDescription>
                      </CommandItemContent>
                    </CommandItem>
                  )
                })}
              </CommandGroup>
            ))}
      </CommandList>
      <CommandFooter>
        {loading
          ? "Searching..."
          : query.trim()
            ? `${results.length} ${results.length === 1 ? "result" : "results"}`
            : "Workspace"}
      </CommandFooter>
    </Command>
  )
}
