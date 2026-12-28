"use client"

import * as React from "react"
import { RotateCcwIcon } from "lucide-react"

import {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} from "@/styles/base-fabricator/ui/chat-input"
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
  QuestionnaireItem,
  QuestionnaireNext,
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
  choices: { value: string; label: string; description?: string }[]
}

const QUESTIONS: Question[] = [
  {
    name: "scope",
    title: "Where should I start?",
    required: true,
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

type Line = { id: number; from: "user" | "agent" | "answer"; text: string }

const OPENING: Line[] = [
  { id: 0, from: "user", text: "Add a billing page with plans and invoices." },
  { id: 1, from: "agent", text: "Before I start, three quick questions." },
]

/** "Where should I start? The API", or nothing for a question left open. */
function getAnswerLine(question: Question, answers: FormData) {
  const labels = answers
    .getAll(question.name)
    .map(
      (value) =>
        question.choices.find((choice) => choice.value === value)?.label
    )
    .filter(Boolean)
  return labels.length > 0
    ? `${question.title} ${labels.join(", ")}`
    : `${question.title} Skipped`
}

export function QuestionnaireChat() {
  const [lines, setLines] = React.useState(OPENING)
  const [active, setActive] = React.useState<string | undefined>(
    QUESTIONS[0]?.name
  )
  const [isAsking, setAsking] = React.useState(true)
  const [draft, setDraft] = React.useState("")
  const formRef = React.useRef<HTMLFormElement>(null)
  const fieldRef = React.useRef<HTMLTextAreaElement>(null)
  const nextId = React.useRef(OPENING.length)

  function say(...next: Omit<Line, "id">[]) {
    setLines((all) => [
      ...all,
      ...next.map((line) => ({ id: nextId.current++, ...line })),
    ])
  }

  // The answered question becomes a line, and the next takes its place.
  function settle(name: string | undefined) {
    const question = QUESTIONS.find((entry) => entry.name === name)
    if (!question || !formRef.current) return
    say({
      from: "answer",
      text: getAnswerLine(question, new FormData(formRef.current)),
    })
  }

  function finish(...next: Omit<Line, "id">[]) {
    say(...next)
    setAsking(false)
    requestAnimationFrame(() => fieldRef.current?.focus())
  }

  function restart() {
    setLines(OPENING)
    nextId.current = OPENING.length
    setActive(QUESTIONS[0]?.name)
    setAsking(true)
  }

  return (
    <div className="mx-auto flex h-[calc(var(--density-32)*15)] w-full max-w-xl flex-col gap-(--density-16)">
      <div
        role="log"
        aria-label="Conversation"
        className="flex min-h-0 flex-1 flex-col overflow-y-auto p-px"
      >
        {lines.map((line) =>
          line.from === "user" ? (
            <Message key={line.id} align="end" className="my-(--density-12)">
              <MessageContent className="items-end">
                <MessageBubble align="end">
                  <MessageBubbleContent>{line.text}</MessageBubbleContent>
                </MessageBubble>
              </MessageContent>
            </Message>
          ) : line.from === "answer" ? (
            <p
              key={line.id}
              className="flex min-h-(--density-28) items-center type-base text-muted-foreground"
            >
              {line.text}
            </p>
          ) : (
            <p key={line.id} className="py-(--density-8) type-base">
              {line.text}
            </p>
          )
        )}
        {isAsking && (
          <Questionnaire
            items={QUESTIONS}
            ref={formRef}
            variant="compact"
            advanceOnSelect
            item={active}
            onItemChange={(next) => {
              settle(active)
              setActive(next)
            }}
            aria-label="Questions from the agent"
            className="mt-(--density-4)"
            onSubmit={(event) => {
              event.preventDefault()
              settle(active)
              finish({ from: "agent", text: "Got it. Starting now." })
            }}
          >
            <QuestionnaireHeader>
              <QuestionnaireProgress />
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
                </QuestionnaireChoices>
              </QuestionnaireItem>
            ))}
            <QuestionnaireActions>
              <QuestionnaireSkip size="sm" />
              <QuestionnaireNext size="sm">Continue</QuestionnaireNext>
              <QuestionnaireSubmit size="sm">Continue</QuestionnaireSubmit>
            </QuestionnaireActions>
          </Questionnaire>
        )}
      </div>
      <ChatInput
        value={draft}
        onValueChange={setDraft}
        onSubmit={(value) => {
          setDraft("")
          if (isAsking) {
            finish(
              { from: "user", text: value },
              { from: "agent", text: "Thanks, I'll go with that." }
            )
          } else say({ from: "user", text: value })
        }}
      >
        <ChatInputTextarea
          ref={fieldRef}
          placeholder={
            isAsking ? "Or answer in your own words" : "Reply to the agent"
          }
        />
        <ChatInputFooter>
          <ChatInputTools>
            <ChatInputButton
              aria-label="Ask the questions again"
              disabled={isAsking}
              onClick={restart}
            >
              <RotateCcwIcon />
            </ChatInputButton>
          </ChatInputTools>
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    </div>
  )
}
