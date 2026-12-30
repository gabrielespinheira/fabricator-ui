import * as React from "react"
import { RecordViewComposed } from "@/examples/base/record-view-composed"
import { RecordViewCustom } from "@/examples/base/record-view-custom"

import {
  isTypingTarget,
  RecordView,
  RecordViewActions,
  RecordViewAside,
  RecordViewBody,
  RecordViewColumns,
  RecordViewContent,
  RecordViewFooter,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewMain,
  type RecordViewMode,
  RecordViewResizeHandle,
  RecordViewRoot,
  RecordViewSection,
  RecordViewState,
  RecordViewSurface,
  RecordViewTitle,
  useRecordView,
  useRecordViewContext,
} from "@/registry/bases/base/ui/record-view"

import { mountFixture } from "./perf/mount"

declare global {
  interface Window {
    /** What the app was told, in order. */
    __recordTold: Record<string, unknown>[]
    /** Title saves waiting for the test to answer them. */
    __titleSaves: { title: string; land(): void; fail(): void }[]
    /** A change from the server, to a record's title. */
    __refreshTitle: (id: string, title: string) => void
  }
}
window.__recordTold = []
window.__titleSaves = []

const aside = (
  <dl>
    <dt>Owner</dt>
    <dd>Maya Chen</dd>
  </dl>
)
const notes = (
  <RecordViewSection title="Notes">
    <p>They want a security review before the trial ends.</p>
  </RecordViewSection>
)

/** The width an app remembers, commands of its own, and a field inside. */
function Side() {
  const [isOpen, setIsOpen] = React.useState(false)
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const [width, setWidth] = React.useState<number>()
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open Northwind
      </button>
      <input aria-label="Behind" />
      <RecordView
        open={isOpen}
        onOpenChange={setIsOpen}
        mode={mode}
        onModeChange={setMode}
        centerSize="wide"
        width={width}
        onWidthChange={(next) => {
          window.__recordTold.push({ what: "width", width: next })
          setWidth(next)
        }}
        maxWidth={700}
        context="Accounts"
        title="Northwind"
        onTitleChange={() => {}}
        onCopyLink={() => window.__recordTold.push({ what: "copied" })}
        onKeyDown={(event) => {
          if (event.key === "j" && !isTypingTarget(event.target))
            window.__recordTold.push({ what: "next record" })
        }}
        commands={{
          archive: {
            label: "Archive",
            icon: <span aria-hidden>▤</span>,
            shortcut: "e",
            surfaces: ["record-header"],
            run: ({ source }) =>
              window.__recordTold.push({ what: "archive", source }),
          },
        }}
        aside={aside}
        footer={<input aria-label="Comment" />}
      >
        {notes}
      </RecordView>
    </>
  )
}

/** Titles that save on a server, which also changes them by itself. */
function Titles() {
  const [titles, setTitles] = React.useState<Record<string, string>>({
    one: "Launch",
    two: "Hiring",
  })
  const [id, setId] = React.useState("one")
  window.__refreshTitle = (record, title) =>
    setTitles((current) => ({ ...current, [record]: title }))
  return (
    <RecordView
      open
      onOpenChange={() => {}}
      recordId={id}
      title={titles[id] ?? ""}
      titleMaxLength={40}
      onTitleChange={(title) =>
        new Promise<void>((resolve, reject) => {
          window.__titleSaves.push({
            title,
            land: resolve,
            fail: () => reject(new Error("offline")),
          })
        })
      }
      actions={
        <button
          type="button"
          onClick={() => setId((last) => (last === "one" ? "two" : "one"))}
        >
          Other record
        </button>
      }
    >
      {notes}
    </RecordView>
  )
}

/** Close asks first, and Escape goes the same way. */
function Asks() {
  const [isOpen, setIsOpen] = React.useState(true)
  return (
    <RecordView
      open={isOpen}
      onOpenChange={setIsOpen}
      mode="center"
      title="Northwind"
      commands={{
        close: {
          run: ({ source, runDefault }) => {
            window.__recordTold.push({ what: "asked", source })
            if (window.__recordTold.length > 2) runDefault()
          },
        },
      }}
    >
      {notes}
    </RecordView>
  )
}

const shared = {
  open: true,
  onOpenChange: () => {},
  onModeChange: () => {},
  onCopyLink: () => {},
  title: "Northwind",
  onTitleChange: () => {},
}

function Whole() {
  return (
    <RecordView {...shared} context="Accounts" aside={aside} footer="A footer">
      {notes}
    </RecordView>
  )
}

/** The same, from its parts, as the docs print it. */
function Composed() {
  return (
    <RecordViewRoot {...shared}>
      <RecordViewSurface>
        <RecordViewHeader>
          <RecordViewHeaderContext>Accounts</RecordViewHeaderContext>
          <RecordViewActions />
        </RecordViewHeader>
        <RecordViewBody>
          <RecordViewContent>
            <RecordViewTitle />
            <RecordViewState>
              <RecordViewColumns>
                <RecordViewAside>{aside}</RecordViewAside>
                <RecordViewMain>{notes}</RecordViewMain>
              </RecordViewColumns>
            </RecordViewState>
          </RecordViewContent>
        </RecordViewBody>
        <RecordViewFooter>A footer</RecordViewFooter>
        <RecordViewResizeHandle />
      </RecordViewSurface>
    </RecordViewRoot>
  )
}

function Status() {
  const { status, setMode } = useRecordViewContext()
  return (
    <button type="button" onClick={() => setMode("page")}>
      {status}
    </button>
  )
}

/** Nothing of ours but the surface, around a view the app holds. */
function Own() {
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  const view = useRecordView({
    ...shared,
    mode,
    onModeChange: setMode,
    title: "",
  })
  return (
    <RecordViewRoot view={view}>
      <RecordViewSurface>
        <Status />
      </RecordViewSurface>
    </RecordViewRoot>
  )
}

mountFixture({
  side: Side,
  titles: Titles,
  asks: Asks,
  whole: Whole,
  composed: Composed,
  own: Own,
  // The page's examples, as they are.
  assembled: RecordViewComposed,
  custom: RecordViewCustom,
})
