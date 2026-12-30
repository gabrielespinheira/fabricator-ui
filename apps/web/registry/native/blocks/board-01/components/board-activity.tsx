import * as React from "react"
import { ArrowUpIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { getBoardPerson } from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import {
  type BoardActivity,
  describeActivity,
  formatTicketTime,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import { usePropertyFormat } from "@/registry/fabricator/shared/hooks/use-property-format"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/native/ui/input-group"
import {
  PropertyAvatar,
  type PropertyDefinition,
} from "@/registry/native/ui/properties"
import {
  RecordViewSection,
  useRecordViewReveal,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"

/** What was said and what changed, oldest first. */
export function BoardActivityList({
  activity,
  properties,
  now,
}: {
  activity: readonly BoardActivity[]
  properties: readonly PropertyDefinition[]
  now: number
}) {
  const reveal = useRecordViewReveal()
  const format = usePropertyFormat()
  const lastRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const seen = React.useRef(activity.length)
  // A comment just sent lands below the fold, so it's brought into view.
  React.useEffect(() => {
    if (activity.length > seen.current && lastRef.current)
      reveal(lastRef.current)
    seen.current = activity.length
  }, [activity.length, reveal])

  return (
    <RecordViewSection title="Activity">
      <View className="gap-(--density-16)">
        {activity.map((entry) => {
          const person = getBoardPerson(entry.personId)
          const time = formatTicketTime(entry.at, now, format.locale)
          return (
            <View
              key={entry.id}
              ref={entry.id === activity.at(-1)?.id ? lastRef : undefined}
              className="flex-row gap-(--density-10)"
            >
              <PropertyAvatar person={person} />
              {entry.kind === "comment" ? (
                <View className="min-w-0 flex-1 gap-(--density-4)">
                  <View className="flex-row items-baseline gap-(--density-8)">
                    <Text
                      weight="medium"
                      numberOfLines={1}
                      className="min-w-0 shrink"
                    >
                      {person.label}
                    </Text>
                    <Text variant="sm" tone="muted" className="shrink-0">
                      {time}
                    </Text>
                  </View>
                  <Text selectable>{entry.text}</Text>
                </View>
              ) : (
                <Text tone="muted" className="min-w-0 flex-1">
                  <Text>{person.label}</Text>{" "}
                  {describeActivity(entry, properties, format)}{" "}
                  <Text variant="sm" tone="muted">
                    {time}
                  </Text>
                </Text>
              )}
            </View>
          )
        })}
      </View>
    </RecordViewSection>
  )
}

/** A comment. Return starts a new line, as it does in a phone's messages. */
export function BoardCommentForm({
  onComment,
}: {
  onComment: (text: string) => void
}) {
  const [text, setText] = React.useState("")
  const comment = text.trim()
  return (
    <InputGroup className="flex-1">
      <InputGroupTextarea
        accessibilityLabel="Comment"
        placeholder="Leave a comment"
        numberOfLines={1}
        className="max-h-40 min-h-0"
        value={text}
        onChangeText={setText}
      />
      <InputGroupAddon align="inline-end" className="self-end">
        <InputGroupButton
          size="icon-xs"
          variant={comment ? "default" : "ghost"}
          accessibilityLabel="Send comment"
          disabled={!comment}
          onPress={() => {
            onComment(comment)
            setText("")
          }}
        >
          <ArrowUpIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
