import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ArchiveIcon, ChevronDownIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import {
  RecordView,
  RecordViewActions,
  RecordViewBody,
  type RecordViewCommands,
  RecordViewContent,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewMain,
  RecordViewMessage,
  type RecordViewMode,
  type RecordViewProps,
  RecordViewRoot,
  RecordViewSection,
  RecordViewSurface,
  RecordViewTitle,
} from "@/registry/native/ui/record-view"
import { Text } from "@/registry/native/ui/text"

const states: NonNullable<RecordViewProps["state"]>[] = [
  "ready",
  "loading",
  "missing",
  "error",
]

function RecordViewExample() {
  return (
    <ExampleWrapper>
      <Example title="States">
        <RecordViewStates />
      </Example>
      <Example title="Your own commands and saves">
        <RecordViewCustom />
      </Example>
      <Example title="From its parts">
        <RecordViewComposed />
      </Example>
    </ExampleWrapper>
  )
}

function RecordViewStates() {
  const [open, setOpen] = React.useState(false)
  const [state, setState] = React.useState<RecordViewProps["state"]>("ready")
  const [title, setTitle] = React.useState("Northwind Traders")
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  return (
    <>
      <View className="flex-row flex-wrap gap-2">
        {states.map((next) => (
          <Button
            key={next}
            variant="outline"
            onPress={() => {
              setState(next)
              setOpen(true)
            }}
          >
            {next.charAt(0).toUpperCase() + next.slice(1)}
          </Button>
        ))}
      </View>
      <RecordView
        open={open}
        onOpenChange={setOpen}
        mode={mode}
        onModeChange={setMode}
        context="Accounts"
        state={state}
        onRetry={() => setState("ready")}
        title={title}
        onTitleChange={setTitle}
      >
        <RecordViewSection title="Last call">
          <Text>
            They want a security review before the trial ends, and a price for
            60 seats.
          </Text>
        </RecordViewSection>
      </RecordView>
    </>
  )
}

const people = ["Nora Ahmed", "Lucas Ferreira", "Hana Sato"]

/** The first save of a name fails, to show what the title does then. */
function RecordViewCustom() {
  const [names, setNames] = React.useState(people)
  const [declined, setDeclined] = React.useState<readonly number[]>([])
  const [index, setIndex] = React.useState<number | null>(null)
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const failed = React.useRef(new Set<string>())
  const place = index ?? 0
  const isDeclined = declined.includes(place)

  async function rename(name: string) {
    await new Promise((resolve) => setTimeout(resolve, 900))
    if (!failed.current.has(name)) {
      failed.current.add(name)
      throw new Error("Offline")
    }
    setNames((list) => list.map((entry, at) => (at === place ? name : entry)))
  }

  const commands: RecordViewCommands = {
    "mode-page": false,
    next: {
      label: "Next applicant",
      icon: <ChevronDownIcon />,
      surfaces: ["record-header"],
      canRun: () => place < names.length - 1,
      run: () => setIndex(place + 1),
    },
    decline: {
      label: "Decline",
      icon: <ArchiveIcon />,
      surfaces: ["record-header"],
      canRun: () => !isDeclined,
      run: () => setDeclined((list) => [...list, place]),
    },
  }

  return (
    <>
      <View className="flex-row flex-wrap gap-2">
        {names.map((name, at) => (
          <Button
            key={people[at]}
            variant="outline"
            onPress={() => setIndex(at)}
          >
            {name}
          </Button>
        ))}
      </View>
      <RecordView
        open={index !== null}
        onOpenChange={(open) => {
          if (!open) setIndex(null)
        }}
        mode={mode}
        onModeChange={setMode}
        centerSize="wide"
        defaultWidth={440}
        commands={commands}
        labels={{ openIn: "Open applicant in", close: "Close applicant" }}
        context={`Applicant ${place + 1} of ${names.length}`}
        recordId={people[place]}
        title={names[place]}
        titlePlaceholder="Name this applicant"
        titleMaxLength={60}
        onTitleChange={rename}
        state={isDeclined ? "missing" : "ready"}
        missing={
          <RecordViewMessage title={`${names[place]} was declined`}>
            <Button
              variant="outline"
              onPress={() =>
                setDeclined((list) => list.filter((at) => at !== place))
              }
            >
              Undo
            </Button>
          </RecordViewMessage>
        }
        aside={<Text>Product designer, can start in February</Text>}
      >
        <RecordViewSection title="First impression">
          <Text>
            Led the redesign of a booking flow, and measured what it changed.
          </Text>
        </RecordViewSection>
      </RecordView>
    </>
  )
}

function RecordViewComposed() {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <Button
        variant="outline"
        className="self-start"
        onPress={() => setOpen(true)}
      >
        Open a note
      </Button>
      <RecordViewRoot
        open={open}
        onOpenChange={setOpen}
        title="Call with Northwind"
      >
        <RecordViewSurface>
          <RecordViewHeader>
            <RecordViewHeaderContext>Notes</RecordViewHeaderContext>
            <RecordViewActions />
          </RecordViewHeader>
          <RecordViewBody>
            <RecordViewContent>
              <RecordViewTitle />
              <RecordViewMain>
                <Text>They want a security review before the trial ends.</Text>
              </RecordViewMain>
            </RecordViewContent>
          </RecordViewBody>
        </RecordViewSurface>
      </RecordViewRoot>
    </>
  )
}

export { RecordViewExample }
