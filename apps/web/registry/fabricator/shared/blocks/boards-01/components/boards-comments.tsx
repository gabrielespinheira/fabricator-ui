"use client"

import * as React from "react"

import { boardsIcons } from "@/registry/bases/__base__/blocks/boards-01/components/boards-icons"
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
} from "@/registry/bases/__base__/ui/input-group"
import { PropertyAvatar } from "@/registry/bases/__base__/ui/properties"
import { RecordViewSection } from "@/registry/bases/__base__/ui/record-view"

/** What was said about a card, oldest first. */
export function BoardsComments({
  comments,
  now,
}: {
  comments: readonly BoardComment[]
  now: number
}) {
  const lastRef = React.useRef<HTMLLIElement>(null)
  const seen = React.useRef(comments.length)
  // One just sent lands below the fold, so it's brought into view.
  React.useEffect(() => {
    if (comments.length > seen.current)
      lastRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    seen.current = comments.length
  }, [comments.length])

  if (comments.length === 0) return null
  return (
    <RecordViewSection title="Comments">
      <ol className="flex flex-col gap-(--density-16)">
        {comments.map(({ id, personId, at, text }) => {
          const person = getPerson(personId)
          return (
            <li
              key={id}
              ref={id === comments.at(-1)?.id ? lastRef : undefined}
              className="flex scroll-my-(--density-16) gap-(--density-10)"
            >
              <PropertyAvatar
                person={person}
                className="size-(--density-24) shrink-0"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-(--density-4) pt-0.5">
                <p className="flex items-baseline gap-(--density-8)">
                  <span className="truncate font-medium">{person.label}</span>
                  <time
                    dateTime={new Date(at).toISOString()}
                    className="type-sm whitespace-nowrap text-muted-foreground"
                  >
                    {formatAgo(at, now)}
                  </time>
                </p>
                <p className="leading-normal wrap-break-word whitespace-pre-wrap">
                  {text}
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </RecordViewSection>
  )
}

/** A comment, sent with Enter. */
export function BoardsCommentForm({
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
          placeholder="Write a comment"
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
            {boardsIcons.send}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
