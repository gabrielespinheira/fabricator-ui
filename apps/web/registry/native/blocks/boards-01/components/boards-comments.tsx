import * as React from "react"
import { ArrowUpIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { getPerson } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import {
  type BoardComment,
  formatAgo,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/native/ui/input-group"
import { PropertyAvatar } from "@/registry/native/ui/properties"
import {
  RecordViewSection,
  useRecordViewReveal,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"

/** What was said about a card, oldest first. */
export function BoardsComments({
  comments,
  now,
}: {
  comments: readonly BoardComment[]
  now: number
}) {
  const reveal = useRecordViewReveal()
  const lastRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const seen = React.useRef(comments.length)
  // One just sent lands below the fold, so it's brought into view.
  React.useEffect(() => {
    if (comments.length > seen.current && lastRef.current)
      reveal(lastRef.current)
    seen.current = comments.length
  }, [comments.length, reveal])

  if (comments.length === 0) return null
  return (
    <RecordViewSection title="Comments">
      <View className="gap-(--density-16)">
        {comments.map(({ id, personId, at, text }) => {
          const person = getPerson(personId)
          return (
            <View
              key={id}
              ref={id === comments.at(-1)?.id ? lastRef : undefined}
              className="flex-row gap-(--density-10)"
            >
              <PropertyAvatar person={person} />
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
                    {formatAgo(at, now)}
                  </Text>
                </View>
                <Text selectable>{text}</Text>
              </View>
            </View>
          )
        })}
      </View>
    </RecordViewSection>
  )
}

/** A comment. Return starts a new line, as it does in a phone's messages. */
export function BoardsCommentForm({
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
        placeholder="Write a comment"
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
