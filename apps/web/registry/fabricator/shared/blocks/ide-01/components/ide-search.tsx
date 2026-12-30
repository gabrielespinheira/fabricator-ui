"use client"

import * as React from "react"

import { ideIcons } from "@/registry/bases/__base__/blocks/ide-01/components/ide-icons"
import {
  IdeIconButton,
  IdeRow,
  IdeSideFrame,
} from "@/registry/bases/__base__/blocks/ide-01/components/ide-parts"
import {
  useIdeContext,
  useIdeTexts,
} from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  countMatches,
  findInFiles,
  formatCount,
  getFolder,
  getName,
  getQueryPattern,
  type IdeMatch,
  type IdeQuery,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/bases/__base__/ui/collapsible"
import { FileTreeIcon } from "@/registry/bases/__base__/ui/file-tree"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/bases/__base__/ui/input-group"
import { Toggle } from "@/registry/bases/__base__/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

const OPTIONS = [
  { key: "isCaseSensitive", label: "Match case", icon: "matchCase" },
  { key: "isWholeWord", label: "Whole word", icon: "wholeWord" },
  { key: "isRegex", label: "Regular expression", icon: "regex" },
] as const satisfies readonly {
  key: keyof IdeQuery
  label: string
  icon: keyof typeof ideIcons
}[]

/** How much of a line comes before what was found, so that it's in sight. */
const LEAD = 18

/** The line a match is in, from a little before it. */
function Excerpt({ text, column, endColumn }: IdeMatch) {
  const start = text.length - text.trimStart().length
  const from = column - 1 - start > LEAD ? column - 1 - LEAD : start
  return (
    <span className="font-mono text-(length:--type-sm-size)">
      {from > start && "…"}
      {text.slice(from, column - 1)}
      <mark className="rounded-[2px] bg-warning/25 text-inherit">
        {text.slice(column - 1, endColumn - 1)}
      </mark>
      {text.slice(endColumn - 1, endColumn + 80)}
    </span>
  )
}

/** Finds text in every file, and puts something else in its place. */
export function IdeSearch() {
  const { openFile, query, replace, setQuery } = useIdeContext()
  const files = useIdeTexts()
  const [replacement, setReplacement] = React.useState("")
  // A long project is searched after the letter that was typed is shown.
  const deferred = React.useDeferredValue(query)
  const found = React.useMemo(
    () => findInFiles(files, deferred),
    [files, deferred]
  )
  const count = countMatches(found)
  const isBroken = query.text !== "" && getQueryPattern(query) === null

  return (
    <IdeSideFrame title="Search">
      <div className="flex flex-col gap-(--density-6) px-(--density-8) pb-(--density-8)">
        <InputGroup>
          <InputGroupInput
            // Opened to search, so that's where typing goes.
            autoFocus
            aria-label="Search in files"
            placeholder="Search in files"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={isBroken ? true : undefined}
            value={query.text}
            onChange={(event) =>
              setQuery({ ...query, text: event.target.value })
            }
          />
          <InputGroupAddon align="inline-end" className="gap-0">
            {OPTIONS.map(({ key, label, icon }) => (
              <Tooltip key={key}>
                <TooltipTrigger
                  render={
                    <Toggle
                      size="sm"
                      aria-label={label}
                      pressed={query[key]}
                      onPressedChange={(isOn) =>
                        setQuery({ ...query, [key]: isOn })
                      }
                      className="size-(--density-24) min-w-0 p-0"
                    />
                  }
                >
                  {ideIcons[icon]}
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
              </Tooltip>
            ))}
          </InputGroupAddon>
        </InputGroup>
        <InputGroup>
          <InputGroupInput
            aria-label="Replace with"
            placeholder="Replace with"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
          />
        </InputGroup>
        <div
          role="status"
          className="flex min-h-(--density-28) items-center justify-between gap-(--density-8) ps-(--density-8) text-(length:--type-sm-size) leading-(--type-sm-leading) text-muted-foreground"
        >
          {isBroken
            ? "This expression isn’t finished."
            : query.text === ""
              ? null
              : count === 0
                ? "Not in any file"
                : `${count} in ${formatCount(found.length, "file")}`}
          {count > 0 && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => replace(found, replacement)}
            >
              Replace all
            </Button>
          )}
        </div>
      </div>
      <div className="px-(--density-8) pb-(--density-16)">
        {found.map(({ path, matches }) => (
          <Collapsible key={path} defaultOpen>
            <CollapsibleTrigger className="group/file flex min-h-(--density-28) w-full items-center gap-(--density-6) rounded-(--radius-control) px-(--density-8) text-start text-(length:--type-base-size) leading-(--type-base-leading) outline-none hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-(--density-40) [&_svg]:size-(--density-icon-16) [&_svg]:shrink-0">
              <span className="flex transition-transform duration-disclosure group-not-data-panel-open/file:-rotate-90 rtl:group-not-data-panel-open/file:rotate-90">
                {ideIcons.chevron}
              </span>
              <FileTreeIcon node={{ id: path, name: getName(path) }} />
              <span className="min-w-0 truncate font-medium">
                {getName(path)}
                <span className="ms-(--density-6) font-normal text-muted-foreground">
                  {getFolder(path)}
                </span>
              </span>
              <span className="ms-auto text-(length:--type-sm-size) text-muted-foreground tabular-nums">
                {matches.length}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ul className="ps-(--density-16)">
                {matches.map((match) => (
                  <li key={`${match.line}:${match.column}`}>
                    <IdeRow
                      onClick={() =>
                        openFile(path, { isPreview: true, at: match })
                      }
                      actions={
                        <IdeIconButton
                          label="Replace"
                          size="icon-xs"
                          onClick={() =>
                            replace([{ path, matches: [match] }], replacement)
                          }
                        >
                          {ideIcons.replace}
                        </IdeIconButton>
                      }
                      end={
                        <span className="text-(length:--type-sm-size) text-muted-foreground tabular-nums">
                          {match.line}
                        </span>
                      }
                    >
                      <Excerpt {...match} />
                    </IdeRow>
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        ))}
      </div>
    </IdeSideFrame>
  )
}
