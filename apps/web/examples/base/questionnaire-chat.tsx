"use client"

import * as React from "react"
import { ListChecksIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/styles/base-fabricator/ui/chat-input"
import { Kbd } from "@/styles/base-fabricator/ui/kbd"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireHeader,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/styles/base-fabricator/ui/questionnaire"

type Question = {
  name: string
  title: string
  multiple?: boolean
  required: boolean
  other?: string
  choices: { value: string; label: string; description?: string }[]
}

const QUESTIONS: Question[] = [
  {
    name: "scope",
    title: "Where should I start?",
    required: true,
    other: "Something else…",
    choices: [
      {
        value: "api",
        label: "The API",
        description: "Plans, prices and invoices first",
      },
      {
        value: "interface",
        label: "The interface",
        description: "The billing screens and their states first",
      },
      {
        value: "slices",
        label: "Both, in small slices",
        description: "One feature end to end at a time",
      },
    ],
  },
  {
    name: "tests",
    title: "How should I test it?",
    required: true,
    choices: [
      { value: "unit", label: "Unit tests" },
      { value: "e2e", label: "End-to-end tests" },
      { value: "none", label: "No tests for now" },
    ],
  },
  {
    name: "checks",
    title: "What should I check before handing it back?",
    multiple: true,
    required: false,
    choices: [
      { value: "types", label: "Types" },
      { value: "lint", label: "Lint" },
      { value: "a11y", label: "Accessibility" },
    ],
  },
]

type Line = { id: number; from: "user" | "agent"; text: string }

const OPENING: Line[] = [
  { id: 0, from: "user", text: "Add a billing page with plans and invoices." },
  { id: 1, from: "agent", text: "Before I start, three quick questions." },
]

function getLabel(name: string, value: FormDataEntryValue) {
  const question = QUESTIONS.find((entry) => entry.name === name)
  return (
    question?.choices.find((choice) => choice.value === value)?.label ??
    (typeof value === "string" ? value : value.name)
  )
}

// The answers as the user's message: one line per question.
function getAnswerMessage(answers: FormData) {
  return QUESTIONS.flatMap((question) => {
    const values = answers.getAll(question.name)
    if (values.length === 0) return []
    const labels = values.map((value) => getLabel(question.name, value))
    return [`${question.title} ${labels.join(", ")}`]
  }).join("\n")
}

export function QuestionnaireChat() {
  const [lines, setLines] = React.useState(OPENING)
  const [isAsking, setAsking] = React.useState(true)
  const [draft, setDraft] = React.useState("")
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const formRef = React.useRef<HTMLFormElement>(null)
  const nextId = React.useRef(OPENING.length)

  function say(from: Line["from"], text: string) {
    setLines((all) => [...all, { id: nextId.current++, from, text }])
  }

  // The questions give the composer back, with the focus.
  function finish(reply: string, answer?: string) {
    if (answer) say("user", answer)
    say("agent", reply)
    setAsking(false)
    requestAnimationFrame(() => fieldRef.current?.focus())
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    finish(
      "Got it. Starting now, I'll check in when the first slice works.",
      getAnswerMessage(new FormData(event.currentTarget))
    )
  }

  function restart() {
    setLines(OPENING)
    nextId.current = OPENING.length
    setAsking(true)
    // The questions take the focus where the user types.
    requestAnimationFrame(() =>
      formRef.current
        ?.querySelector<HTMLInputElement>("fieldset[data-active] input")
        ?.focus()
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-(--density-16)">
      <div
        role="log"
        aria-label="Conversation"
        className="flex flex-col gap-(--density-12)"
      >
        {lines.map((line) =>
          line.from === "user" ? (
            <Message key={line.id} align="end">
              <MessageContent className="items-end">
                <MessageBubble align="end">
                  <MessageBubbleContent className="whitespace-pre-line">
                    {line.text}
                  </MessageBubbleContent>
                </MessageBubble>
              </MessageContent>
            </Message>
          ) : (
            <Message key={line.id}>
              <MessageContent className="type-sm">{line.text}</MessageContent>
            </Message>
          )
        )}
      </div>
      <div className="flex flex-col">
        {isAsking && (
          // Docked on the composer: tucked under its top edge, a step back.
          <Questionnaire
            items={QUESTIONS}
            ref={formRef}
            advanceOnSelect
            aria-label="Questions from the agent"
            className="mx-(--density-6) -mb-(--density-16) w-auto animate-in rounded-t-[calc(var(--radius-control)+var(--density-8))] bg-surface-2 px-(--density-12) pt-(--density-12) pb-(--density-28) ring-1 ring-border/60 duration-move ease-enter fade-in-0 slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0"
            onSubmit={handleSubmit}
            onKeyDown={(event) => {
              // Escape on the first question isn't a step back: it stops.
              if (event.key !== "Escape" || event.defaultPrevented) return
              event.preventDefault()
              finish("No problem. Tell me how you'd like to start.")
            }}
          >
            <QuestionnaireHeader>
              <QuestionnaireProgress />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  finish("No problem. Tell me how you'd like to start.")
                }
              >
                Dismiss
                <Kbd>esc</Kbd>
              </Button>
            </QuestionnaireHeader>
            {QUESTIONS.map((question) => (
              <QuestionnaireItem
                key={question.name}
                name={question.name}
                multiple={question.multiple}
                required={question.required}
              >
                <QuestionnaireTitle>{question.title}</QuestionnaireTitle>
                <QuestionnaireChoices>
                  {question.choices.map((choice) => (
                    <QuestionnaireChoice
                      key={choice.value}
                      value={choice.value}
                    >
                      {choice.label}
                      {choice.description && (
                        <QuestionnaireChoiceDescription>
                          {choice.description}
                        </QuestionnaireChoiceDescription>
                      )}
                    </QuestionnaireChoice>
                  ))}
                  {question.other && (
                    <QuestionnaireInput
                      aria-label="Another place to start"
                      placeholder={question.other}
                    />
                  )}
                </QuestionnaireChoices>
              </QuestionnaireItem>
            ))}
            <QuestionnaireActions>
              <QuestionnairePrevious size="sm">Back</QuestionnairePrevious>
              <QuestionnaireSkip size="sm" />
              <QuestionnaireNext size="sm">Continue</QuestionnaireNext>
              <QuestionnaireSubmit size="sm">Send answers</QuestionnaireSubmit>
            </QuestionnaireActions>
          </Questionnaire>
        )}
        <ChatInput
          value={draft}
          onValueChange={setDraft}
          className="relative"
          onSubmit={(value) => {
            setDraft("")
            if (isAsking) finish("Thanks, I'll go with that.", value)
            else say("user", value)
          }}
        >
          <ChatInputTextarea
            ref={fieldRef}
            placeholder={
              isAsking ? "Or answer in your own words…" : "Reply to the agent…"
            }
          />
          <ChatInputFooter>
            <ChatInputTools>
              <ChatInputButton
                aria-label="Ask the questions again"
                disabled={isAsking}
                onClick={restart}
              >
                <ListChecksIcon />
              </ChatInputButton>
            </ChatInputTools>
            <ChatInputActions>
              <ChatInputSubmit />
            </ChatInputActions>
          </ChatInputFooter>
        </ChatInput>
      </div>
    </div>
  )
}
