import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"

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
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import {
  IdeIcon,
  IdeIconButton,
  IdeRow,
  IdeSideFrame,
} from "@/registry/native/blocks/ide-01/components/ide-parts"
import { Button } from "@/registry/native/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/registry/native/ui/collapsible"
import { FileTreeIcon } from "@/registry/native/ui/file-tree"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import { Text } from "@/registry/native/ui/text"
import { Toggle } from "@/registry/native/ui/toggle"

const OPTIONS = [
  { key: "isCaseSensitive", label: "Match case", icon: "matchCase" },
  { key: "isWholeWord", label: "Whole word", icon: "wholeWord" },
  { key: "isRegex", label: "Regular expression", icon: "regex" },
] as const satisfies readonly {
  key: keyof IdeQuery
  label: string
  icon: keyof typeof ideIcons
}[]

/** Code is typed as it is: nothing corrects it. */
const AS_TYPED = {
  autoCapitalize: "none",
  autoComplete: "off",
  autoCorrect: false,
  spellCheck: false,
} as const

/** How much of a line comes before what was found, so that it's in sight. */
const LEAD = 18

/** The line a match is in, from a little before it. */
function Excerpt({ text, column, endColumn }: IdeMatch) {
  const start = text.length - text.trimStart().length
  const from = column - 1 - start > LEAD ? column - 1 - LEAD : start
  return (
    <Text variant="sm" className="font-mono">
      {from > start && "…"}
      {text.slice(from, column - 1)}
      <Text variant="sm" className="bg-warning/25 font-mono">
        {text.slice(column - 1, endColumn - 1)}
      </Text>
      {text.slice(endColumn - 1, endColumn + 80)}
    </Text>
  )
}

/** Finds text in every file, and puts something else in its place. */
export function IdeSearch() {
  const { openFile, query, replace, setQuery } = useIdeContext()
  const files = useIdeTexts()
  const [replacement, setReplacement] = React.useState("")
  /** Files whose matches are folded away. */
  const [folded, setFolded] = React.useState<readonly string[]>([])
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
      <View className="gap-(--density-6) px-(--density-8) pb-(--density-8)">
        <InputGroup>
          <InputGroupInput
            {...AS_TYPED}
            accessibilityLabel="Search in files"
            placeholder="Search in files"
            returnKeyType="search"
            aria-invalid={isBroken}
            value={query.text}
            onChangeText={(text) => setQuery({ ...query, text })}
          />
          <InputGroupAddon align="inline-end" className="gap-0">
            {OPTIONS.map(({ key, label, icon }) => (
              <Toggle
                key={key}
                size="sm"
                accessibilityLabel={label}
                pressed={query[key]}
                onPressedChange={(isOn) => setQuery({ ...query, [key]: isOn })}
                className="size-(--density-28) min-w-0 px-0"
              >
                {ideIcons[icon]}
              </Toggle>
            ))}
          </InputGroupAddon>
        </InputGroup>
        <InputGroup>
          <InputGroupInput
            {...AS_TYPED}
            accessibilityLabel="Replace with"
            placeholder="Replace with"
            returnKeyType="done"
            value={replacement}
            onChangeText={setReplacement}
          />
        </InputGroup>
        <View
          accessibilityLiveRegion="polite"
          className="min-h-(--density-32) flex-row items-center justify-between gap-(--density-8) ps-(--density-8)"
        >
          <Text variant="sm" tone="muted">
            {isBroken
              ? "This expression isn’t finished."
              : query.text === ""
                ? null
                : count === 0
                  ? "Not in any file"
                  : `${count} in ${formatCount(found.length, "file")}`}
          </Text>
          {count > 0 ? (
            <Button
              variant="outline"
              size="xs"
              onPress={() => replace(found, replacement)}
            >
              Replace all
            </Button>
          ) : null}
        </View>
      </View>
      <View className="px-(--density-8) pb-(--density-16)">
        {found.map(({ path, matches }) => {
          const isOpen = !folded.includes(path)
          return (
            <Collapsible
              key={path}
              open={isOpen}
              onOpenChange={(next) =>
                setFolded((current) =>
                  next
                    ? current.filter((entry) => entry !== path)
                    : [...current, path]
                )
              }
            >
              <CollapsibleTrigger className="min-h-11 flex-row items-center gap-(--density-6) rounded-(--radius-control) px-(--density-8) active:bg-hover">
                <View className={cn(!isOpen && "-rotate-90 rtl:rotate-90")}>
                  <IdeIcon>{ideIcons.chevron}</IdeIcon>
                </View>
                <FileTreeIcon node={{ id: path, name: getName(path) }} />
                <Text
                  weight="medium"
                  numberOfLines={1}
                  className="min-w-0 flex-1"
                >
                  {getName(path)}
                  <Text tone="muted" weight="regular">
                    {"  "}
                    {getFolder(path)}
                  </Text>
                </Text>
                <Text variant="sm" tone="muted" tabular>
                  {matches.length}
                </Text>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <View className="ps-(--density-16)">
                  {matches.map((match) => (
                    <IdeRow
                      key={`${match.line}:${match.column}`}
                      onPress={() =>
                        openFile(path, { isPreview: true, at: match })
                      }
                      actions={
                        <IdeIconButton
                          label="Replace"
                          size="icon-sm"
                          onPress={() =>
                            replace([{ path, matches: [match] }], replacement)
                          }
                        >
                          {ideIcons.replace}
                        </IdeIconButton>
                      }
                      end={
                        <Text variant="sm" tone="muted" tabular>
                          {match.line}
                        </Text>
                      }
                    >
                      <Excerpt {...match} />
                    </IdeRow>
                  ))}
                </View>
              </CollapsibleContent>
            </Collapsible>
          )
        })}
      </View>
    </IdeSideFrame>
  )
}
