"use client"

import * as React from "react"

import { boardIcons } from "@/registry/bases/__base__/blocks/board-01/components/board-icons"
import { getBoardPerson } from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import {
  type BoardActivity,
  describeActivity,
  formatTicketTime,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import { usePropertyFormat } from "@/registry/bases/__base__/hooks/use-property-format"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/bases/__base__/ui/input-group"
import {
  PropertyAvatar,
  type PropertyDefinition,
} from "@/registry/bases/__base__/ui/properties"
import { RecordViewSection } from "@/registry/bases/__base__/ui/record-view"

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
  const format = usePropertyFormat()
  const lastRef = React.useRef<HTMLLIElement>(null)
  const seen = React.useRef(activity.length)
  // A comment just sent lands below the fold, so it's brought into view.
  React.useEffect(() => {
    if (activity.length > seen.current)
      lastRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    seen.current = activity.length
  }, [activity.length])

  return (
    <RecordViewSection title="Activity">
      <ol className="flex flex-col gap-(--density-16)">
        {activity.map((entry) => {
          const person = getBoardPerson(entry.personId)
          const time = (
            <time
              dateTime={new Date(entry.at).toISOString()}
              className="text-(length:--type-sm-size) leading-(--type-sm-leading) whitespace-nowrap text-muted-foreground"
            >
              {formatTicketTime(entry.at, now, format.locale)}
            </time>
          )
          return (
            <li
              key={entry.id}
              ref={entry.id === activity.at(-1)?.id ? lastRef : undefined}
              className="flex scroll-my-(--density-16) gap-(--density-10)"
            >
              <PropertyAvatar
                person={person}
                className="size-(--density-24) shrink-0"
              />
              {entry.kind === "comment" ? (
                <div className="flex min-w-0 flex-1 flex-col gap-(--density-4) pt-0.5">
                  <p className="flex items-baseline gap-(--density-8)">
                    <span className="truncate font-medium">{person.label}</span>
                    {time}
                  </p>
                  <p className="leading-normal wrap-break-word whitespace-pre-wrap">
                    {entry.text}
                  </p>
                </div>
              ) : (
                <p className="min-w-0 flex-1 pt-0.5 leading-normal text-muted-foreground">
                  <span className="text-foreground">{person.label}</span>{" "}
                  {describeActivity(entry, properties, format)} {time}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </RecordViewSection>
  )
}

/** A comment, sent with Enter. */
export function BoardCommentForm({
  onComment,
}: {
  onComment: (text: string) => void
}) {
  const [text, setText] = React.useState("")
  function send() {
    if (!text.trim()) return
    onComment(text.trim())
    setText("")
  }
  return (
    <form
      className="flex-1"
      onSubmit={(event) => {
        event.preventDefault()
        send()
      }}
    >
      <InputGroup>
        <InputGroupTextarea
          aria-label="Comment"
          placeholder="Leave a comment"
          rows={1}
          className="field-sizing-content max-h-40 min-h-0"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key !== "Enter" ||
              event.shiftKey ||
              event.nativeEvent.isComposing
            )
              return
            event.preventDefault()
            send()
          }}
        />
        <InputGroupAddon align="inline-end" className="self-end">
          <InputGroupButton
            type="submit"
            size="icon-xs"
            variant={text.trim() ? "default" : "ghost"}
            aria-label="Send comment"
          >
            {boardIcons.send}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
