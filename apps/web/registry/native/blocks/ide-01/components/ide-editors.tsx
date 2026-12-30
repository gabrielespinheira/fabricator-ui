import * as React from "react"
import { View } from "react-native"

import { useIdeContext } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import {
  getFolder,
  getName,
  type IdeTab,
  parseTabId,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import { ideIcons } from "@/registry/native/blocks/ide-01/components/ide-icons"
import { IdeIconButton } from "@/registry/native/blocks/ide-01/components/ide-parts"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  type CodeDiagnostic,
  CodeEditor,
  type CodeEditorActions,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorKeyboardBar,
  CodeEditorMinimap,
  useCodeEditor,
} from "@/registry/native/ui/code-editor"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { FileTreeIcon } from "@/registry/native/ui/file-tree"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/native/ui/resizable"
import { Skeleton } from "@/registry/native/ui/skeleton"
import {
  TabStrip,
  TabStripList,
  TabStripOverflow,
  TabStripTab,
} from "@/registry/native/ui/tab-strip"

const NO_DIAGNOSTICS: CodeDiagnostic[] = []

/** The open files, on one side or both. */
export function IdeEditors() {
  const { tabs } = useIdeContext()
  return (
    <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
      {tabs.strips.flatMap((_, index) => [
        ...(index > 0
          ? [
              <ResizableHandle
                key={`handle-${index}`}
                accessibilityLabel="Resize the two sides"
              />,
            ]
          : []),
        <ResizablePanel
          key={`editor-${index}`}
          id={`ide-editor-${index}`}
          minSize={200}
        >
          <IdeEditorGroup index={index} />
        </ResizablePanel>,
      ])}
    </ResizablePanelGroup>
  )
}

const VIEW_NAMES = { file: null, unstaged: "changes", staged: "staged" }

function IdeEditorGroup({ index }: { index: number }) {
  const { closeTabs, files, show, status, tabs } = useIdeContext()
  const strip = tabs.strips[index]
  if (!strip) return null
  const { active, activeId } = strip
  const file = files.find(({ path }) => path === active?.path)
  const change = file?.unstaged ? "unstaged" : file?.staged ? "staged" : null

  return (
    <View
      className="min-h-0 flex-1"
      // Files open on the side that was last touched.
      onTouchStart={() => tabs.focus(index)}
    >
      {strip.tabs.length > 0 ? (
        <TabStrip
          {...strip.stripProps}
          onClose={(ids) => closeTabs(index, ids)}
        >
          <TabStripList
            aria-label={index === 0 ? "Open files" : "Open files, second side"}
          >
            {strip.tabs.map((id) => {
              const { path, view } = parseTabId(id)
              const name = getName(path)
              const viewName = VIEW_NAMES[view]
              return (
                <TabStripTab
                  key={id}
                  value={id}
                  title={viewName ? `${name}, ${viewName}` : name}
                  icon={
                    viewName ? (
                      ideIcons.diff
                    ) : (
                      <FileTreeIcon node={{ id: path, name }} />
                    )
                  }
                  preview={strip.preview === id}
                  pinned={strip.pinned.includes(id)}
                  status={
                    files.some((entry) => entry.path === path && entry.isDirty)
                      ? "dirty"
                      : undefined
                  }
                >
                  {name}
                </TabStripTab>
              )
            })}
          </TabStripList>
          <TabStripOverflow />
          {active && active.view === "file" && change ? (
            <IdeIconButton
              label="Show changes"
              onPress={() => show({ path: active.path, view: change })}
            >
              {ideIcons.diff}
            </IdeIconButton>
          ) : null}
          {active && active.view !== "file" && file?.exists ? (
            <IdeIconButton
              label="Show the file"
              onPress={() => show({ path: active.path, view: "file" })}
            >
              {ideIcons.code}
            </IdeIconButton>
          ) : null}
          {active && tabs.strips.length === 1 ? (
            <IdeIconButton
              label="Split"
              onPress={() => show(active, { isBeside: true })}
            >
              {ideIcons.split}
            </IdeIconButton>
          ) : null}
        </TabStrip>
      ) : null}
      {status !== "ready" ? (
        <IdeCodeSkeleton />
      ) : active ? (
        <IdeFileView
          // One editor for every file: it keeps each one's place.
          key={active.view === "file" ? "file" : activeId}
          tab={active}
          index={index}
        />
      ) : (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyTitle>No file open</EmptyTitle>
            <EmptyDescription>
              Pick one in the project, or search for it by name.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </View>
  )
}

const LINES = ["52%", "68%", "40%", "74%", "58%", "30%"] as const

function IdeCodeSkeleton() {
  return (
    <View className="flex-1 gap-(--density-10) p-(--density-16)">
      {LINES.map((width) => (
        <Skeleton key={width} className="h-(--density-12)" style={{ width }} />
      ))}
    </View>
  )
}

/** Typing on one side makes it the one files open on. */
function TakesFocus({ index }: { index: number }) {
  const { tabs } = useIdeContext()
  const { isFocused } = useCodeEditor()
  const focus = React.useEffectEvent(() => tabs.focus(index))
  React.useEffect(() => {
    if (isFocused) focus()
  }, [isFocused])
  return null
}

/** A file to write in, or what changed in it. */
export function IdeFileView({
  tab: { path, view },
  index = 0,
}: {
  tab: IdeTab
  index?: number
}) {
  const {
    caret,
    discard,
    editors,
    fix,
    problems,
    project,
    save,
    settings,
    tabs,
    viewStates,
  } = useIdeContext()
  const { size } = useAppShell()
  const actions = React.useRef<CodeEditorActions>(null)
  const document = project?.getDocument(path)
  const name = getName(path)
  const isFocused = tabs.focused === index

  // Commands from outside go to the editor someone is in.
  React.useLayoutEffect(() => {
    const all = editors.current
    const mine = actions.current
    if (mine) all.set(index, mine)
    return () => {
      if (all.get(index) === mine) all.delete(index)
    }
  }, [editors, index])

  // Looking at a file's changes doesn't lose the place in the file.
  React.useLayoutEffect(() => {
    const states = viewStates.current
    if (!document || view !== "file") return
    const last = states.get(document)
    const mine = actions.current
    if (last) mine?.setViewState(last)
    return () => {
      const state = mine?.getViewState()
      if (state) states.set(document, state)
    }
  }, [document, view, viewStates])

  // A place someone asked for: a problem, a match, a failed test. A phone
  // shows it without its keyboard over it.
  const { target } = tabs
  const isPhone = size === "phone"
  const reached = React.useRef(0)
  React.useEffect(() => {
    if (!target || view !== "file" || parseTabId(target.tab).path !== path)
      return
    if (!isFocused || reached.current === target.turn) return
    reached.current = target.turn
    actions.current?.reveal(
      {
        line: target.line,
        column: target.column,
        endColumn: target.endColumn,
      },
      { align: "center", flash: true, focus: !isPhone }
    )
  }, [target, view, path, isFocused, isPhone])

  const diagnostics = React.useMemo(() => {
    const mine = problems.filter((problem) => problem.path === path)
    if (mine.length === 0) return NO_DIAGNOSTICS
    return mine.map((problem): CodeDiagnostic => {
      const { line, column, endColumn, fix: answer } = problem
      return {
        from: { line, column },
        to: { line, column: endColumn },
        severity: problem.severity,
        message: problem.message,
        source: problem.source,
        actions: answer && [
          { label: answer.label, run: () => void fix(problem) },
        ],
      }
    })
  }, [problems, path, fix])

  const shared = {
    filename: name,
    actionsRef: actions,
    // The code fills its card, so the editor draws no box of its own.
    className:
      "bg-app-shell-main min-h-0 flex-1 rounded-none border-0 shadow-none",
    settings: {
      wordWrap: settings.isWrapped ? "on" : "off",
      stickyScroll: true,
    } as const,
  }

  if (view === "staged")
    return (
      <CodeEditor
        {...shared}
        value={project?.getStaged(path) ?? ""}
        original={project?.getHead(path) ?? ""}
        readOnly
      >
        <CodeEditorDiff aria-label={`Staged changes in ${name}`} />
      </CodeEditor>
    )
  if (!document)
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyTitle>{name} was deleted</EmptyTitle>
          <EmptyDescription>
            The next commit takes it out of {getFolder(path) || "the project"}.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onPress={() => discard([path])}>
            Bring it back
          </Button>
        </EmptyContent>
      </Empty>
    )
  return (
    <CodeEditor
      {...shared}
      document={document}
      // A new file has nothing to differ from.
      original={project?.getStaged(path) ?? (view === "file" ? undefined : "")}
      diagnostics={diagnostics}
      onSave={() => void save([path])}
      onCaretChange={(next) => {
        if (isFocused) caret.set(next)
      }}
    >
      {view === "file" ? (
        <CodeEditorContent aria-label={name}>
          <CodeEditorFind />
          {settings.hasMinimap &&
          size === "desktop" &&
          tabs.strips.length === 1 ? (
            <CodeEditorMinimap />
          ) : null}
        </CodeEditorContent>
      ) : (
        <CodeEditorDiff aria-label={`Changes in ${name}`}>
          <CodeEditorFind />
        </CodeEditorDiff>
      )}
      <CodeEditorKeyboardBar />
      <TakesFocus index={index} />
    </CodeEditor>
  )
}
