"use client"

import * as React from "react"

import { RelateAvatar } from "@/registry/bases/__base__/blocks/landing-01/components/relate-avatar"
import { relateIcons } from "@/registry/bases/__base__/blocks/landing-01/components/relate-icons"
import { RelateMark } from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import {
  RelateHeading,
  RelateSection,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-section"
import { useStreamedAnswer } from "@/registry/bases/__base__/blocks/landing-01/hooks/use-streamed-answer"
import {
  PEOPLE,
  SUPPORT_ANSWERS,
} from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Card, CardContent } from "@/registry/bases/__base__/ui/card"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/registry/bases/__base__/ui/message"
import { MessageResponse } from "@/registry/bases/__base__/ui/message-response"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/registry/bases/__base__/ui/toggle-group"

/** Ask one of the questions and read the answer as a customer would. */
export function RelateSupport() {
  const [askedId, setAskedId] = React.useState(SUPPORT_ANSWERS[0].id)
  const asked =
    SUPPORT_ANSWERS.find(({ id }) => id === askedId) ?? SUPPORT_ANSWERS[0]
  const { ref, text, isDone } = useStreamedAnswer(asked.id, asked.answer)

  return (
    <RelateSection id="support">
      <div className="grid gap-(--density-gap-40) lg:grid-cols-[5fr_6fr] lg:gap-20">
        <div className="flex flex-col gap-(--density-gap-32) lg:py-6">
          <RelateHeading id="support" title="Answers in seconds, with sources">
            Relate AI replies from your help articles and the customer’s own
            record. When a question needs a person, it hands over the whole
            conversation.
          </RelateHeading>
          <div className="flex flex-col gap-(--density-gap-12)">
            <p id="support-questions" className="font-medium">
              Ask as Priya
            </p>
            <ToggleGroup
              aria-labelledby="support-questions"
              orientation="vertical"
              className="w-full max-w-md"
              value={[askedId]}
              onValueChange={([next]) => {
                if (typeof next === "string") setAskedId(next)
              }}
            >
              {SUPPORT_ANSWERS.map(({ id, question }) => (
                <ToggleGroupItem
                  key={id}
                  value={id}
                  className="justify-start text-start whitespace-normal"
                >
                  {relateIcons.chat}
                  {question}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </div>
        <Card ref={ref} className="h-[26rem] sm:h-[22rem]">
          <CardContent className="flex flex-1 flex-col gap-(--density-gap-24) sm:px-(--density-gap-24) sm:pt-(--density-8)">
            <Message key={asked.id} align="end">
              <MessageContent>
                <MessageBubble>
                  <MessageBubbleContent>{asked.question}</MessageBubbleContent>
                </MessageBubble>
              </MessageContent>
            </Message>
            <div className="flex gap-(--density-12)">
              <RelateMark className="mt-0.5 size-5 shrink-0 text-primary-mark" />
              <div className="flex min-w-0 flex-1 flex-col gap-(--density-gap-16)">
                <MessageResponse
                  streaming={!isDone}
                  placeholder="Checking the record…"
                >
                  {text}
                </MessageResponse>
                {isDone && (
                  <ul
                    aria-label="Sources"
                    className="flex animate-in flex-wrap gap-(--density-6) duration-sheet ease-enter fade-in-0"
                  >
                    {asked.sources.map((source) => (
                      <li key={source}>
                        <Badge variant="secondary">
                          {relateIcons.source}
                          {source}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            {isDone && asked.handoff && (
              <p className="mt-auto flex animate-in items-center gap-(--density-10) duration-sheet ease-enter fade-in-0 slide-in-from-bottom-1">
                <RelateAvatar person="daniel" />
                <span>
                  <span className="font-medium">{PEOPLE.daniel.name}</span>{" "}
                  <span className="text-muted-foreground">
                    joined with the full conversation
                  </span>
                </span>
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </RelateSection>
  )
}
