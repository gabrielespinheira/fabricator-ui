"use client"

// One record on screen: what its header offers as commands, the title someone
// is typing or that failed to save, the side panel's width, and its words. The
// web and React Native views read the same controller.
import * as React from "react"

import {
  type CommandApi,
  useCommandList,
} from "@/registry/bases/__base__/hooks/use-command-list"
import {
  type Command,
  type CommandChanges,
  type CommandPatch,
  resolveCommands,
} from "@/registry/bases/__base__/lib/command-set"
import { useLabels } from "@/registry/bases/__base__/lib/locale"
import {
  RECORD_VIEW_LABELS,
  type RecordViewLabels,
} from "@/registry/bases/__base__/lib/record-view-labels"
import {
  isTitleDraftKept,
  RECORD_VIEW_WIDTH,
  type RecordViewMode,
  recordViewModes,
  type RecordViewProps,
  type RecordViewStatus,
  type RecordViewTitleDraft,
  type RecordViewTitleStatus,
} from "@/registry/bases/__base__/lib/record-view-model"

// MARK: The title

type RecordViewTitleOptions = Pick<
  RecordViewProps,
  "recordId" | "title" | "onTitleChange"
>

type RecordViewTitleField = {
  /** What the field shows: what was typed, or the record's title. */
  text: string
  status: "idle" | RecordViewTitleStatus
  /** What the last save was rejected with, while `status` is `failed`. */
  error: unknown
  isEditable: boolean
  setText(text: string): void
  /**
   * Saves what was typed; an empty title goes back to the one it had. A field
   * that ends with its own text, as a phone's does, can hand it over.
   */
  save(typed?: string): void
  /** Sends a title that failed once more. */
  retry(): void
  /** Goes back to the record's title. */
  discard(): void
}

type Draft = RecordViewTitleDraft & { error?: unknown }

/**
 * A title edited where it's read. Each record keeps its own draft, so one that
 * failed is still there after opening another record and coming back.
 */
function useRecordViewTitle({
  recordId,
  title,
  onTitleChange,
}: RecordViewTitleOptions): RecordViewTitleField {
  const key = recordId ?? ""
  const [drafts, setDrafts] = React.useState<
    Readonly<Record<string, Draft | undefined>>
  >({})
  // Only the last title sent for a record has a say in how it went.
  const sends = React.useRef(new Map<string, number>())
  const known = drafts[key]
  const isKept =
    known !== undefined &&
    isTitleDraftKept(known, title, recordId !== undefined)
  // The record caught up, or is another one: what was typed is over.
  if (known && !isKept) setDrafts({ ...drafts, [key]: undefined })
  const draft = isKept ? known : undefined
  const shown = draft?.text ?? title

  function put(next: Draft | undefined) {
    setDrafts((current) => ({ ...current, [key]: next }))
  }
  function settle(token: number, status: "saved" | "failed", error?: unknown) {
    if (sends.current.get(key) !== token) return
    setDrafts((current) => {
      const sent = current[key]
      return sent?.status === "saving"
        ? { ...current, [key]: { ...sent, status, error } }
        : current
    })
  }
  function send(text: string) {
    const token = (sends.current.get(key) ?? 0) + 1
    sends.current.set(key, token)
    const result = onTitleChange?.(text)
    const isSaving = result instanceof Promise
    put({ text, base: title, status: isSaving ? "saving" : "saved" })
    if (isSaving)
      result.then(
        () => settle(token, "saved"),
        (error: unknown) => settle(token, "failed", error)
      )
  }

  return {
    text: shown,
    status: draft?.status ?? "idle",
    error: draft?.error,
    isEditable: onTitleChange !== undefined,
    setText: (text) => put({ text, base: title, status: "editing" }),
    save: (typed = shown) => {
      if (draft?.status !== "editing" && typed === shown) return
      const text = typed.trim()
      if (text && text !== title) send(text)
      else put(undefined)
    },
    retry: () => {
      if (draft?.status === "failed") send(draft.text)
    },
    discard: () => put(undefined),
  }
}

// MARK: Commands

/** What asked for it: a press, a key, a menu, a button or code. */
type RecordViewCommandSource = "pointer" | "key" | "menu" | "button" | "code"

type RecordViewCommandContext = {
  /** The view, with everything it can do and its other commands. */
  view: RecordViewController
  recordId?: string
  /** The mode someone asked for, on `change-mode`. */
  nextMode?: RecordViewMode
  source: RecordViewCommandSource
  surface?: string
}

/** What `runCommand` takes beside an id. */
type RecordViewCommandDetails = Partial<Omit<RecordViewCommandContext, "view">>

type RecordViewCommand = Command<RecordViewCommandContext>

type RecordViewPatch = false | CommandPatch<RecordViewCommandContext>

type RecordViewCommandPatches = {
  readonly "copy-link"?: RecordViewPatch
  readonly "change-mode"?: RecordViewPatch
  readonly "mode-side"?: RecordViewPatch
  readonly "mode-center"?: RecordViewPatch
  readonly "mode-page"?: RecordViewPatch
  readonly close?: RecordViewPatch
  /** A command of the app's own. */
  readonly [id: string]: RecordViewPatch | undefined
}

/**
 * Changes what people can do. By id: `false` turns a command off, an object
 * changes part of it, and an id we don't have adds one, before Close. A
 * function gets the whole list, to reorder it.
 */
type RecordViewCommands =
  | ((defaults: RecordViewCommand[]) => readonly RecordViewCommand[])
  | RecordViewCommandPatches

/** The buttons at the end of the header. */
const RECORD_VIEW_HEADER_SURFACE = "record-header"

/** What a view does by itself, in the order its header shows it. */
function createRecordViewCommands(
  labels: RecordViewLabels,
  {
    canCopyLink,
    canChangeMode,
  }: Record<"canCopyLink" | "canChangeMode", boolean>
): RecordViewCommand[] {
  return [
    {
      id: "copy-link",
      label: labels.copyLink,
      surfaces: [RECORD_VIEW_HEADER_SURFACE],
      isShown: () => canCopyLink,
      run: ({ view }) => view.copyLink(),
    },
    {
      id: "change-mode",
      label: labels.openIn,
      surfaces: [RECORD_VIEW_HEADER_SURFACE],
      isShown: () => canChangeMode,
      items: recordViewModes.map(({ id }) => ({
        id: `mode-${id}`,
        label: labels[id],
        isActive: ({ view }) => view.mode === id,
        run: ({ view, source, surface }) =>
          view.runCommand("change-mode", { nextMode: id, source, surface }),
      })),
      run: ({ view, nextMode }) => {
        if (nextMode) view.setMode(nextMode)
      },
    },
    {
      id: "close",
      label: labels.close,
      surfaces: [RECORD_VIEW_HEADER_SURFACE],
      run: ({ view }) => view.setOpen(false),
    },
  ]
}

/** An app's changes by id, with what they add before Close and not after it. */
function keepCloseLast(
  commands: RecordViewCommandPatches
): CommandChanges<RecordViewCommandContext> {
  return (defaults) => {
    const list = resolveCommands<RecordViewCommandContext, RecordViewCommand>(
      defaults,
      commands
    )
    return [
      ...list.filter(({ id }) => id !== "close"),
      ...list.filter(({ id }) => id === "close"),
    ]
  }
}

/** Whether an app gave a command of ours something else to do. */
function hasOwnRun(commands: RecordViewCommands | undefined, id: string) {
  if (typeof commands !== "object") return false
  const patch = commands[id]
  return !!patch && patch.run !== undefined
}

// MARK: The view

type UseRecordViewOptions = Pick<
  RecordViewProps,
  | "open"
  | "onOpenChange"
  | "mode"
  | "onModeChange"
  | "recordId"
  | "title"
  | "onTitleChange"
  | "titlePlaceholder"
  | "titleMaxLength"
  | "state"
  | "isReadOnly"
  | "onRetry"
  | "onCopyLink"
  | "centerSize"
> & {
  /** The side panel's width in pixels, when the app keeps it. */
  width?: number
  /** Where it starts, and what a double-click goes back to. 448 when unset. */
  defaultWidth?: number
  /** Once a drag ends, and on each key: the place to remember it. */
  onWidthChange?: (width: number) => void
  /** 320 when unset. */
  minWidth?: number
  /** 960 when unset, and never more than the window has room for. */
  maxWidth?: number
  /** Whether people can resize the side panel. On by default. */
  isResizable?: boolean
  /** What people can do. See `RecordViewCommands`. */
  commands?: RecordViewCommands
  /** Other words, over the ones of `LocaleProvider` or the root. */
  labels?: Partial<RecordViewLabels>
}

type RecordViewController = CommandApi<
  RecordViewCommandContext,
  RecordViewCommandDetails
> & {
  recordId: string | undefined
  isOpen: boolean
  mode: RecordViewMode
  status: RecordViewStatus
  isReadOnly: boolean
  centerSize: "default" | "wide"
  /** The record's title, and the field that edits it. */
  title: string
  titleField: RecordViewTitleField
  titlePlaceholder: string
  titleMaxLength: number | undefined
  /** The side panel's width; unset until someone or the app sets one. */
  width: number | undefined
  minWidth: number | undefined
  maxWidth: number | undefined
  isResizable: boolean
  labels: RecordViewLabels
  /** Opens or closes it, as `onOpenChange` hears it. */
  setOpen(open: boolean): void
  setMode(mode: RecordViewMode): void
  setWidth(width: number): void
  /** Back to `defaultWidth`. */
  resetWidth(): void
  /** What `onCopyLink` returned. */
  copyLink(): unknown
  /** Loads the record again; none without `onRetry`. */
  retry: (() => void) | undefined
}

/** The state of a Record View, for an interface of your own or around ours. */
function useRecordView({
  open,
  onOpenChange,
  mode = "side",
  onModeChange,
  recordId,
  title,
  onTitleChange,
  titlePlaceholder,
  titleMaxLength,
  state = "ready",
  isReadOnly = false,
  onRetry,
  onCopyLink,
  centerSize = "default",
  width,
  defaultWidth,
  onWidthChange,
  minWidth,
  maxWidth,
  isResizable = true,
  commands,
  labels: ownLabels,
}: UseRecordViewOptions): RecordViewController {
  const labels = useLabels(RECORD_VIEW_LABELS, ownLabels)
  const titleField = useRecordViewTitle({
    recordId,
    title,
    onTitleChange: isReadOnly ? undefined : onTitleChange,
  })
  const [ownWidth, setOwnWidth] = React.useState(defaultWidth)

  const canCopyLink = !!onCopyLink || hasOwnRun(commands, "copy-link")
  const canChangeMode = !!onModeChange || hasOwnRun(commands, "change-mode")
  const defaults = React.useMemo(
    () => createRecordViewCommands(labels, { canCopyLink, canChangeMode }),
    [canChangeMode, canCopyLink, labels]
  )
  const changes = React.useMemo(
    () => (typeof commands === "object" ? keepCloseLast(commands) : commands),
    [commands]
  )
  const api = useCommandList<
    RecordViewCommandContext,
    RecordViewCommandDetails
  >(defaults, changes, (details) => ({
    source: "code",
    recordId,
    ...details,
    view: controller,
  }))
  const controller: RecordViewController = {
    ...api,
    recordId,
    isOpen: open,
    mode,
    status: state,
    isReadOnly,
    centerSize,
    title,
    titleField,
    titlePlaceholder: titlePlaceholder ?? labels.titlePlaceholder,
    titleMaxLength,
    width: width ?? ownWidth,
    minWidth,
    maxWidth,
    isResizable,
    labels,
    setOpen: onOpenChange,
    setMode: (next) => onModeChange?.(next),
    setWidth: (next) => {
      setOwnWidth(next)
      onWidthChange?.(next)
    },
    resetWidth: () => {
      setOwnWidth(defaultWidth)
      onWidthChange?.(defaultWidth ?? RECORD_VIEW_WIDTH.default)
    },
    copyLink: () => onCopyLink?.(),
    retry: onRetry,
  }
  return controller
}

// MARK: Context

const RecordViewContext = React.createContext<RecordViewController | null>(null)

/** Gives the parts inside it their view, across a React Native portal too. */
function RecordViewProvider({
  view,
  children,
}: {
  view: RecordViewController
  children?: React.ReactNode
}) {
  return React.createElement(
    RecordViewContext.Provider,
    { value: view },
    children
  )
}

/** The view around a part, or nothing. */
function useOptionalRecordView(): RecordViewController | null {
  return React.use(RecordViewContext)
}

/** The view around a part of it: its state, and everything it can do. */
function useRecordViewContext(): RecordViewController {
  const view = useOptionalRecordView()
  if (!view) throw new Error("This part belongs inside a `RecordViewRoot`.")
  return view
}

export {
  RECORD_VIEW_HEADER_SURFACE,
  RecordViewProvider,
  useOptionalRecordView,
  useRecordView,
  useRecordViewContext,
  useRecordViewTitle,
  type RecordViewCommand,
  type RecordViewCommandContext,
  type RecordViewCommandDetails,
  type RecordViewCommands,
  type RecordViewCommandSource,
  type RecordViewController,
  type RecordViewTitleField,
  type RecordViewTitleOptions,
  type UseRecordViewOptions,
}
