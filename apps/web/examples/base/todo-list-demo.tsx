"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { type TodoItem, TodoList } from "@/styles/base-fabricator/ui/todo-list"

const PLAN: TodoItem[] = [
  {
    id: "read",
    content: "Read the current chat-input model",
    activeForm: "Reading the current chat-input model",
    status: "pending",
  },
  {
    id: "groups",
    content: "Add groups to the command menu",
    activeForm: "Adding groups to the command menu",
    status: "pending",
  },
  {
    id: "tests",
    content: "Write tests for argument hints",
    activeForm: "Writing tests for argument hints",
    status: "pending",
  },
  {
    id: "port",
    content: "Port the change to React Native",
    activeForm: "Porting the change to React Native",
    status: "pending",
  },
  {
    id: "build",
    content: "Run the registry build",
    activeForm: "Running the registry build",
    status: "pending",
  },
]

function getPlanAt(step: number): TodoItem[] {
  return PLAN.map((item, index) => ({
    ...item,
    status:
      index < step ? "completed" : index === step ? "in_progress" : "pending",
  }))
}

export function TodoListDemo() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const [endedAt, setEndedAt] = React.useState<number>()

  React.useEffect(() => {
    setStep(0)
    setStartedAt(Date.now())
    setEndedAt(undefined)
    const timer = window.setInterval(() => {
      setStep((value) => {
        if (value + 1 >= PLAN.length) {
          window.clearInterval(timer)
          setEndedAt(Date.now())
        }
        return value + 1
      })
    }, 1400)
    return () => window.clearInterval(timer)
  }, [run])

  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-12)">
      <TodoList
        key={run}
        items={getPlanAt(step)}
        startedAt={startedAt}
        endedAt={endedAt}
      />
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={step < PLAN.length}
        onClick={() => setRun((value) => value + 1)}
      >
        Run again
      </Button>
    </div>
  )
}
