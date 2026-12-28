"use client"

// How the parts of a Controls panel reach its values, on React web and React
// Native alike. The panel's own context never changes while someone edits: a
// control subscribes to its one value, so a drag renders one row.
import * as React from "react"

import {
  type ControlCondition,
  type ControlEntry,
  type ControlNumberRange,
  type ControlsSearchResult,
  type ControlsStore,
  type ControlValues,
  createControlsStore,
  formatControlNumber,
  getConditionPaths,
  getScrubPoints,
  getStepSize,
  getValueAt,
  isMixed,
  joinPath,
  matchesCondition,
  type Mixed,
  resolveNumberText,
  scrubNumber,
  searchControls,
  type StepKeys,
  stepNumber,
} from "@/registry/bases/__base__/lib/controls-model"
import {
  createTrackedStore,
  type TrackedStore,
  useTrackedSelector,
} from "@/registry/bases/__base__/lib/tracked-store"

// MARK: Panel

type ControlsVariant = "filled" | "outline"

type ControlsSize = "sm" | "default" | "lg"

type ControlsSearchState = {
  query: string
  /** The rows and groups that match; null while nothing is searched for. */
  result: ControlsSearchResult | null
}

type ControlsSearch = {
  state: TrackedStore<ControlsSearchState>
  register: (entry: ControlEntry) => () => void
  setQuery: (query: string) => void
}

type ControlsContextValue = {
  store: ControlsStore<ControlValues>
  search: ControlsSearch
  variant: ControlsVariant
  /** For the menus and popups a control opens outside the panel. */
  size: ControlsSize
  isDisabled: boolean
  isReadOnly: boolean
  isLoading: boolean
  /** Where a mixed value starts from once someone drags or steps it. */
  getMixedStart: (path: string) => unknown
}

const ControlsContext = React.createContext<ControlsContextValue | null>(null)

/** The path of the object or list item the rows sit in. */
const ControlScopeContext = React.createContext<string | undefined>(undefined)

type ControlGroupEntry = { id: string; title?: string }

const NO_GROUPS: readonly ControlGroupEntry[] = []

/** The groups around a row, outermost first. */
const ControlGroupsContext =
  React.createContext<readonly ControlGroupEntry[]>(NO_GROUPS)

/** A search that works out its matches once per query, however many rows read them. */
function createControlsSearch(): ControlsSearch {
  const entries = new Map<string, ControlEntry>()
  const state = createTrackedStore<ControlsSearchState>({
    query: "",
    result: null,
  })
  let isQueued = false
  const run = (query: string) =>
    state.set({ query, result: searchControls(entries.values(), query) })
  // Rows that come and go while a query is on are counted in one pass.
  const refresh = () => {
    if (isQueued || state.get().query === "") return
    isQueued = true
    queueMicrotask(() => {
      isQueued = false
      run(state.get().query)
    })
  }
  return {
    state,
    register: (entry) => {
      entries.set(entry.id, entry)
      refresh()
      return () => {
        entries.delete(entry.id)
        refresh()
      }
    },
    setQuery: run,
  }
}

type ControlsStateProps<T extends object> = {
  /** A store made with `useControlsStore`, to read the values outside the panel. */
  store?: ControlsStore<T>
  /** The values, when a parent holds them. */
  values?: T
  /** The first values, and what Reset goes back to. */
  defaultValues?: T
  /**
   * Where a `MIXED` number starts once someone drags or steps it, usually the
   * first selected item's own values. 0 when left out.
   */
  mixedValues?: Partial<T>
  /** Every change, each frame of a drag included. */
  onValuesChange?: (
    values: T,
    change: { name: string; value: unknown; previousValue: unknown }
  ) => void
  /** The end of an edit: a drag's release, Enter, blur, a choice. For undo and saving. */
  onValuesCommitted?: (
    values: T,
    change: { name: string; value: unknown; previousValue: unknown }
  ) => void
  disabled?: boolean
  readOnly?: boolean
  /** Holds every row's height with a skeleton while the values load. */
  loading?: boolean
  /** Filled controls, or a hairline frame on each. */
  variant?: ControlsVariant
  /** Compact rows, the regional density or spacious ones. Touch never gets compact. */
  size?: ControlsSize
}

const EMPTY_VALUES = {}

/** What `Controls` does on every platform: owns the store and hears its changes. */
function useControlsRoot<T extends object>({
  store: storeProp,
  values,
  defaultValues,
  mixedValues,
  onValuesChange,
  onValuesCommitted,
  disabled = false,
  readOnly = false,
  loading = false,
  variant = "filled",
  size = "sm",
}: ControlsStateProps<T>): ControlsContextValue {
  const [ownStore] = React.useState(() =>
    createControlsStore<object>(
      defaultValues ?? values ?? EMPTY_VALUES,
      values ?? defaultValues ?? EMPTY_VALUES
    )
  )
  // A store of known values is read here by path, where names are plain text.
  const store = (storeProp ??
    ownStore) as unknown as ControlsStore<ControlValues>
  const [search] = React.useState(createControlsSearch)
  const isControlled = values !== undefined

  const onChange = React.useEffectEvent(
    (...change: Parameters<NonNullable<typeof onValuesChange>>) =>
      onValuesChange?.(...change)
  )
  const onCommit = React.useEffectEvent(
    (...change: Parameters<NonNullable<typeof onValuesCommitted>>) =>
      onValuesCommitted?.(...change)
  )
  React.useLayoutEffect(
    () =>
      store.listen({
        isControlled,
        onChange: (next, change) => onChange(next as T, change),
        onCommit: (next, change) => onCommit(next as T, change),
      }),
    [store, isControlled]
  )
  React.useLayoutEffect(() => {
    if (values) store.sync(values as ControlValues)
  }, [store, values])
  React.useLayoutEffect(() => {
    if (defaultValues) store.setDefaults(defaultValues as ControlValues)
  }, [store, defaultValues])

  const latestMixed = React.useRef(mixedValues)
  React.useLayoutEffect(() => {
    latestMixed.current = mixedValues
  })

  return React.useMemo(
    () => ({
      store,
      search,
      variant,
      size,
      isDisabled: disabled,
      isReadOnly: readOnly,
      isLoading: loading,
      getMixedStart: (path) => getValueAt(latestMixed.current, path),
    }),
    [store, search, variant, size, disabled, readOnly, loading]
  )
}

/** The panel around, or null for a control that stands on its own. */
function useControlsContext() {
  return React.use(ControlsContext)
}

/** A store for a panel whose values are read elsewhere, such as on a canvas. */
function useControlsStore<T extends object>(
  defaultValues: T | (() => T)
): ControlsStore<T> {
  const [store] = React.useState(() =>
    createControlsStore(
      typeof defaultValues === "function" ? defaultValues() : defaultValues
    )
  )
  return store
}

/** The store of the panel around. Reading from it doesn't subscribe to it. */
function useControls(): ControlsStore<ControlValues> {
  const panel = useControlsContext()
  if (!panel) throw new Error("useControls must be used inside <Controls>.")
  return panel.store
}

const subscribeToNothing = () => () => {}

function useValueAt(
  store: Pick<ControlsStore, "getValue" | "subscribe"> | undefined,
  path: string | undefined
) {
  const subscribe = React.useCallback(
    (listener: () => void) =>
      store && path !== undefined
        ? store.subscribe(path, listener)
        : subscribeToNothing(),
    [store, path]
  )
  const getSnapshot = () =>
    store && path !== undefined ? store.getValue(path) : undefined
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** One value. The component renders again when that value changes, and only then. */
function useControlValue<T extends object, K extends keyof T & string>(
  name: K,
  store: ControlsStore<T>
): T[K]
function useControlValue<T = unknown>(name: string): T
function useControlValue(
  name: string,
  store?: Pick<ControlsStore, "getValue" | "subscribe">
): unknown {
  const panel = useControlsContext()
  const scope = React.use(ControlScopeContext)
  return useValueAt(store ?? panel?.store, store ? name : joinPath(scope, name))
}

/** Every value. The component renders again on any change. */
function useControlValues<T extends object>(store: ControlsStore<T>): T
function useControlValues(): ControlValues
function useControlValues(
  store?: Pick<ControlsStore, "get" | "subscribe">
): object {
  const panel = useControlsContext()
  const source = store ?? panel?.store
  const subscribe = React.useCallback(
    (listener: () => void) =>
      source ? source.subscribe(undefined, listener) : subscribeToNothing(),
    [source]
  )
  const getSnapshot = () => source?.get() ?? EMPTY_VALUES
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

const NO_PATHS: readonly string[] = []

/**
 * Something true or false about the values, told again only when it flips.
 * Give the paths it reads: none for never, undefined for all of them.
 */
function useControlsCheck(
  check: (store: ControlsStore) => boolean,
  paths: readonly string[] | undefined
) {
  const store = useControlsContext()?.store
  const subscribe = React.useCallback(
    (listener: () => void) => {
      if (!store) return subscribeToNothing()
      if (!paths) return store.subscribe(undefined, listener)
      const stops = paths.map((path) => store.subscribe(path, listener))
      return () => {
        for (const stop of stops) stop()
      }
    },
    [store, paths]
  )
  const getSnapshot = () => (store ? check(store) : false)
  return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

const INERT_SEARCH = createTrackedStore<ControlsSearchState>({
  query: "",
  result: null,
})

function useControlsSearch<S>(select: (state: ControlsSearchState) => S) {
  const panel = useControlsContext()
  return useTrackedSelector(panel?.search.state ?? INERT_SEARCH, select)
}

// MARK: Row

/** What a label drag does to the number beside it. */
type ControlScrub = {
  start: () => void
  /** Travel in points since the drag began. */
  move: (travel: number, keys?: StepKeys) => void
  end: () => void
  cancel: () => void
}

type ControlRowContextValue = {
  /** The path of the row's value, its scope included. */
  path: string | undefined
  labelId: string
  /** The label as text, where a control can't point at it by id. */
  label: string | undefined
  descriptionId: string | undefined
  errorId: string | undefined
  isDisabled: boolean
  isReadOnly: boolean
  isInvalid: boolean
  /** A number claims its label for dragging; the first one in the row gets it. */
  claimScrub: (scrub: ControlScrub) => () => void
}

const ControlRowContext = React.createContext<ControlRowContextValue | null>(
  null
)

type ControlRowProps = {
  /** The value it edits: a name, or a path such as `shadow.x`. */
  name?: string
  /** Every value the row holds, for the dot and Reset, when there are several. */
  names?: readonly string[]
  /** Other words the search finds the row by. */
  keywords?: readonly string[]
  /** Shows the row only while this holds. Its value stays. */
  when?: ControlCondition
  disabled?: boolean
  readOnly?: boolean
  /** The value left its default. Read from the panel when left out. */
  modified?: boolean
  /** Puts the value back. Read from the panel when left out. */
  onReset?: () => void
}

/** What `Control` works out on every platform. */
function useControlRow({
  name,
  names,
  label,
  keywords,
  when,
  disabled = false,
  readOnly = false,
  modified,
  onReset,
  hasDescription,
  hasError,
}: ControlRowProps & {
  label: string | undefined
  hasDescription: boolean
  hasError: boolean
}) {
  const id = React.useId()
  const panel = useControlsContext()
  const scope = React.use(ControlScopeContext)
  const groups = React.use(ControlGroupsContext)
  const path = name === undefined ? undefined : joinPath(scope, name)
  const namesKey = names?.map((entry) => joinPath(scope, entry)).join("\n")
  const paths = React.useMemo(
    () => (namesKey ? namesKey.split("\n") : path ? [path] : NO_PATHS),
    [namesKey, path]
  )

  const conditionKey = getConditionPaths(when, scope)?.join("\n")
  const conditionPaths = React.useMemo(
    () =>
      conditionKey === undefined
        ? undefined
        : conditionKey
          ? conditionKey.split("\n")
          : NO_PATHS,
    [conditionKey]
  )
  const isMet = useControlsCheck(
    (store) => matchesCondition(when, store.get(), scope),
    conditionPaths
  )
  const isWanted = isMet || when === undefined || panel === null

  const search = panel?.search
  const keywordsKey = keywords?.join("\n")
  React.useEffect(() => {
    if (!search || !label || !isWanted) return
    // A group's name finds every row in it.
    const titles = groups.flatMap(({ title }) => title ?? [])
    return search.register({
      id,
      label,
      keywords: [...titles, ...(keywordsKey?.split("\n") ?? [])],
      groups: groups.map((group) => group.id),
    })
  }, [search, id, label, keywordsKey, groups, isWanted])
  const isFound = useControlsSearch(({ result }) =>
    result ? result.rows.has(id) : true
  )

  const isChanged = useControlsCheck(
    (store) => paths.some((entry) => store.isModified(entry)),
    modified === undefined ? paths : NO_PATHS
  )
  // Values on their way haven't changed from anything yet.
  const isLoading = panel?.isLoading ?? false
  const isModified = !isLoading && (modified ?? isChanged)
  const reset =
    onReset ??
    (panel && paths.length > 0
      ? () => {
          for (const entry of paths) panel.store.reset(entry)
        }
      : undefined)

  const scrub = React.useRef<ControlScrub | null>(null)
  const claimScrub = React.useCallback((next: ControlScrub) => {
    if (scrub.current) return () => {}
    scrub.current = next
    return () => {
      scrub.current = null
    }
  }, [])

  const isDisabled = disabled || (panel?.isDisabled ?? false)
  const isReadOnly = readOnly || (panel?.isReadOnly ?? false)
  const labelId = `${id}-label`
  const descriptionId = hasDescription ? `${id}-description` : undefined
  const errorId = hasError ? `${id}-error` : undefined
  const context = React.useMemo(
    () => ({
      path,
      labelId,
      label,
      descriptionId,
      errorId,
      isDisabled,
      isReadOnly,
      isInvalid: hasError,
      claimScrub,
    }),
    [
      path,
      labelId,
      label,
      descriptionId,
      errorId,
      isDisabled,
      isReadOnly,
      hasError,
      claimScrub,
    ]
  )

  return {
    context,
    /** The search shows it. A row out of a search stays mounted. */
    isFound,
    /** Its `when` holds. */
    isWanted,
    isModified,
    isLoading,
    reset,
    /** The number the label drags, if the row has one. */
    scrub,
  }
}

// MARK: Value

type ControlValueProps<T> = {
  /** The value it edits. The row's own name when left out. */
  name?: string
  /** The value, for a control outside a panel. `MIXED` when a selection differs. */
  value?: T | Mixed | null
  defaultValue?: T
  /** Every change, each frame of a drag included. */
  onValueChange?: (value: T) => void
  /** The end of an edit: a drag's release, Enter, blur or a choice. */
  onValueCommitted?: (value: T) => void
  disabled?: boolean
  readOnly?: boolean
}

/**
 * A value of the panel, or of its own when it has no name or no panel. Custom
 * controls use this to join a panel: read `value`, call `setValue` as it
 * changes and `commit` when the edit ends.
 */
function useControl<T>({
  name,
  value: valueProp,
  defaultValue,
  onValueChange,
  onValueCommitted,
  disabled = false,
  readOnly = false,
}: ControlValueProps<T>) {
  const panel = useControlsContext()
  const scope = React.use(ControlScopeContext)
  const row = React.use(ControlRowContext)
  const path = name === undefined ? row?.path : joinPath(scope, name)
  const store =
    valueProp === undefined && path !== undefined ? panel?.store : undefined
  const stored = useValueAt(store, path)
  const [own, setOwn] = React.useState<T | undefined>(defaultValue)

  // Null is a value that was cleared; undefined is one nobody set.
  const held = store ? stored : own
  const current =
    valueProp !== undefined
      ? valueProp
      : held === undefined
        ? defaultValue
        : held
  const isValueMixed = isMixed(current)
  const value = (isValueMixed ? undefined : (current ?? undefined)) as
    T | undefined
  // The value of an edit that hasn't ended.
  const edit = React.useRef<{ value: T } | null>(null)

  const setValue = (next: T) => {
    edit.current = { value: next }
    if (store && path !== undefined) store.set(path, next)
    else if (valueProp === undefined) setOwn(next)
    onValueChange?.(next)
  }
  const commit = () => {
    if (store && path !== undefined) store.commit(path)
    if (edit.current) onValueCommitted?.(edit.current.value)
    edit.current = null
  }

  return {
    value,
    isMixed: isValueMixed,
    /** Where a mixed value starts from, for an edit that adds to it. */
    getMixedStart: () =>
      path === undefined ? undefined : panel?.getMixedStart(path),
    setValue,
    /** Ends the edit, for undo and saving. */
    commit,
    /** Sets a value that is an edit of its own, such as a choice in a menu. */
    choose: (next: T) => {
      setValue(next)
      commit()
    },
    isDisabled: disabled || (row?.isDisabled ?? panel?.isDisabled ?? false),
    isReadOnly: readOnly || (row?.isReadOnly ?? panel?.isReadOnly ?? false),
    isInvalid: row?.isInvalid ?? false,
    variant: panel?.variant ?? "filled",
    size: panel?.size ?? "default",
    /** The row's label as text. */
    label: row?.label,
    /** Names and describes the element that takes focus. */
    labelProps: {
      "aria-labelledby": row?.labelId,
      "aria-describedby":
        [row?.descriptionId, row?.errorId].filter(Boolean).join(" ") ||
        undefined,
    },
  }
}

/** A handler object that stays the same while what it calls moves on. */
function useStableScrub(scrub: ControlScrub) {
  const latest = React.useRef(scrub)
  React.useLayoutEffect(() => {
    latest.current = scrub
  })
  const [stable] = React.useState<ControlScrub>(() => ({
    start: () => latest.current.start(),
    move: (travel, keys) => latest.current.move(travel, keys),
    end: () => latest.current.end(),
    cancel: () => latest.current.cancel(),
  }))
  return stable
}

type ControlNumberProps = ControlValueProps<number> &
  ControlNumberRange & {
    /** Decimals shown. As many as the step has, and two at least, when left out. */
    precision?: number
  }

/**
 * A number someone types, steps or drags. Typing keeps its text to itself
 * until Enter or blur, so a half-written "1" of "120" never reaches the panel.
 */
function useControlNumber({
  min,
  max,
  step = 1,
  largeStep,
  smallStep,
  precision,
  claimsLabel = true,
  getMixedStart,
  ...props
}: ControlNumberProps & {
  /** Whether dragging the row's label changes this number. */
  claimsLabel?: boolean
  /** Where a mixed value starts from; the panel's when left out. */
  getMixedStart?: () => unknown
}) {
  const control = useControl<number>(props)
  const { value = null, isMixed: isValueMixed, setValue, commit } = control
  const [draft, setDraft] = React.useState<string | null>(null)
  const range = { min, max, step, largeStep, smallStep }
  const canEdit = !control.isDisabled && !control.isReadOnly
  const getStart = () => {
    if (!isValueMixed) return value
    const start = (getMixedStart ?? control.getMixedStart)()
    return typeof start === "number" ? start : null
  }

  // Where the edit began, for Escape; and where the drag's current stretch did.
  const editStart = React.useRef<number | null>(null)
  const drag = React.useRef({ start: 0, travel: 0, size: step })

  const commitDraft = () => {
    if (draft !== null) {
      const next = resolveNumberText(draft, range)
      setDraft(null)
      if (next !== null && next !== value) setValue(next)
    }
    commit()
  }

  const scrub = useStableScrub({
    start: () => {
      if (!canEdit) return
      setDraft(null)
      editStart.current = value
      drag.current = { start: getStart() ?? 0, travel: 0, size: step }
    },
    move: (travel, keys = {}) => {
      if (!canEdit) return
      const size = getStepSize(range, keys)
      const isRebased = size !== drag.current.size
      // Pressing Shift halfway changes the pace from here on, not the way so far.
      if (isRebased)
        drag.current = { start: value ?? drag.current.start, travel, size }
      const next = scrubNumber({
        start: drag.current.start,
        travel: travel - drag.current.travel,
        step: size,
        points: getScrubPoints(range),
        min,
        max,
      })
      if (next !== value) setValue(next)
    },
    end: () => commit(),
    cancel: () => {
      if (editStart.current !== null) setValue(editStart.current)
      commit()
    },
  })

  const claimScrub = React.use(ControlRowContext)?.claimScrub
  const claims = claimsLabel && canEdit
  React.useLayoutEffect(() => {
    if (claims) return claimScrub?.(scrub)
  }, [claims, claimScrub, scrub])

  return {
    ...control,
    value,
    range,
    canEdit,
    text:
      draft ??
      (isValueMixed ? "" : formatControlNumber(value, { step, precision })),
    scrub,
    /** Remembers the value Escape goes back to. */
    startEdit: () => {
      editStart.current = value
    },
    setDraft: (text: string) => {
      if (canEdit) setDraft(text)
    },
    commitDraft,
    /** Puts back what the edit began with. False when nothing had changed. */
    revert: () => {
      const start = editStart.current
      const isChanged = start !== null && start !== value
      setDraft(null)
      if (isChanged) setValue(start)
      return isChanged || draft !== null
    },
    /** One step from what is typed, or from the value. Shift and Alt change its size. */
    step: (direction: 1 | -1, keys?: StepKeys) => {
      if (!canEdit) return
      const typed = draft === null ? null : resolveNumberText(draft, range)
      setDraft(null)
      const next = stepNumber(typed ?? getStart(), direction, range, keys)
      if (next !== value) setValue(next)
    },
  }
}

/** Text that keeps what is being typed until it holds. */
function useControlDraft(text: string, onCommit: (text: string) => void) {
  const [draft, setDraft] = React.useState<string | null>(null)
  return {
    text: draft ?? text,
    isEditing: draft !== null,
    setDraft,
    commitDraft: () => {
      if (draft !== null && draft !== text) onCommit(draft)
      setDraft(null)
    },
    revert: () => setDraft(null),
  }
}

export {
  ControlGroupsContext,
  ControlRowContext,
  ControlsContext,
  ControlScopeContext,
  useControl,
  useControlDraft,
  useControlNumber,
  useControlRow,
  useControls,
  useControlsCheck,
  useControlsContext,
  useControlsRoot,
  useControlsSearch,
  useControlsStore,
  useControlValue,
  useControlValues,
}
export type {
  ControlGroupEntry,
  ControlNumberProps,
  ControlRowProps,
  ControlScrub,
  ControlsContextValue,
  ControlsStateProps,
  ControlsVariant,
  ControlValueProps,
}
