import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { TodoList, type TodoItem } from "@/registry/native/ui/todo-list"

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
    content: "Port the change to Radix and React Aria",
    activeForm: "Porting the change to Radix and React Aria",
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

function TodoListExample() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)
  const [startedAt, setStartedAt] = React.useState<number>()
  const [endedAt, setEndedAt] = React.useState<number>()

  React.useEffect(() => {
    setStep(0)
    setStartedAt(Date.now())
    setEndedAt(undefined)
    const timer = setInterval(() => {
      setStep((value) => {
        if (value + 1 >= PLAN.length) {
          clearInterval(timer)
          setEndedAt(Date.now())
        }
        return value + 1
      })
    }, 1400)
    return () => clearInterval(timer)
  }, [run])

  return (
    <ExampleWrapper>
      <Example title="Running">
        <View className="gap-3 self-stretch">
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
            onPress={() => setRun((value) => value + 1)}
          >
            Run again
          </Button>
        </View>
      </Example>
      <Example title="States">
        <View className="gap-3 self-stretch">
          <TodoList items={[]} planning />
          <TodoList
            items={[
              { content: "Generate the migration", status: "completed" },
              {
                content: "Apply it to staging",
                status: "failed",
                detail: "lock timeout",
              },
              { content: "Backfill the new column", status: "pending" },
            ]}
          />
          <TodoList
            stopped
            items={[
              { content: "Draft the release notes", status: "completed" },
              { content: "Bump the version", status: "completed" },
              { content: "Publish to npm", status: "cancelled" },
              { content: "Announce the release", status: "pending" },
            ]}
          />
          <TodoList
            startedAt={0}
            endedAt={192_000}
            items={[
              { content: "Read the model", status: "completed" },
              { content: "Add groups", status: "completed" },
              { content: "Write tests", status: "completed" },
            ]}
          />
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { TodoListExample }
