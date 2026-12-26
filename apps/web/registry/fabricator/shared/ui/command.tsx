"use client"

import * as React from "react"
import { Command as CommandPrimitive } from "cmdk"
import { cn } from "cn"

import {
  closeCommandPage,
  type CommandHint,
  type CommandPageEntry,
  getCommandHints,
  getCommandKeyAction,
  openCommandPage,
} from "@/registry/bases/__base__/lib/command-model"
import {
  FluidHoverHighlight,
  useFluidHover,
  useMergedRef,
} from "@/registry/bases/__base__/lib/fluid-hover"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"
import { Kbd } from "@/registry/bases/__base__/ui/kbd"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Fabricator override of the upstream command menu, a combobox over a
// listbox (WAI-ARIA combobox pattern: focus stays in the search, and
// aria-activedescendant names the highlighted row). The list is a fluid
// hover container, so one highlight glides between items; cmdk marks its
// active item with data-selected="true", so arrow keys move the same
// highlight. A row can open a page of further commands in place
// (CommandPage), with the search field showing where you are.
const COMMAND_ITEMS = "[cmdk-item]"
// cmdk always sets data-disabled ("true" or "false").
const COMMAND_DISABLED = '[data-disabled="true"], [aria-disabled="true"]'

type CommandPageMeta = { title?: string; icon?: React.ReactNode }

type CommandState = {
  pages: readonly string[]
  /** Undefined for a menu that never loads. */
  loading: boolean | undefined
  selectedPage: string | undefined
  openPage: (page: string, opener?: string) => void
  goBack: () => void
  getPageMeta: (page: string) => CommandPageMeta | undefined
  registerPage: (page: string, meta: CommandPageMeta) => void
  registerSearch: (search: CommandSearchHandle | null) => void
}

type CommandSearchHandle = {
  get: () => string
  set: (search: string) => void
}

const CommandContext = React.createContext<CommandState | null>(null)
// The page a part was declared in; null for the root.
const CommandPageScope = React.createContext<string | null>(null)
// Set by CommandDialog, so the footer offers Esc to close and Escape inside a
// page goes back instead of closing the dialog.
const CommandDialogContext = React.createContext<{
  backEvent: React.RefObject<Event | null>
} | null>(null)

function useCommandState() {
  return React.use(CommandContext)
}

const subscribeNever = () => () => {}

/** False on the server and while hydrating, where cmdk has counted no rows yet. */
function useIsCounted() {
  return React.useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false
  )
}

/** True while a part declared at the root should hide because a page is open. */
function useHiddenByPage() {
  const state = useCommandState()
  const scope = React.use(CommandPageScope)
  return scope === null && (state?.pages.length ?? 0) > 0
}

function pageTitle(page: string, meta: CommandPageMeta | undefined) {
  return meta?.title ?? page.charAt(0).toUpperCase() + page.slice(1)
}

type CommandProps = React.ComponentProps<typeof CommandPrimitive> & {
  /** Pins a density: `sm` compact, `lg` spacious; the default follows the region. */
  size?: "sm" | "default" | "lg"
  /** The open pages, root first: `[]` at the root. */
  pages?: string[]
  defaultPages?: string[]
  onPagesChange?: (pages: string[]) => void
  /** Results are on their way: the search shows a spinner, CommandLoading its rows, and CommandEmpty waits. */
  loading?: boolean
}

function Command({
  className,
  size = "default",
  pages: pagesProp,
  defaultPages,
  onPagesChange,
  loading,
  value: valueProp,
  defaultValue,
  onValueChange,
  onKeyDown,
  children,
  ref,
  ...props
}: CommandProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const mergedRef = useMergedRef(rootRef, ref)
  const dialog = React.use(CommandDialogContext)

  const [uncontrolledPages, setUncontrolledPages] = React.useState<string[]>(
    () => defaultPages ?? []
  )
  const pages = pagesProp ?? uncontrolledPages
  // What each level left behind, kept beside the page names a parent may own.
  const entries = React.useRef<CommandPageEntry[]>([])
  const stack = pages.map((page, index): CommandPageEntry =>
    entries.current[index]?.page === page
      ? entries.current[index]
      : { page, value: "", search: "" }
  )

  const [uncontrolledValue, setUncontrolledValue] = React.useState(
    defaultValue ?? ""
  )
  const value = valueProp ?? uncontrolledValue
  const setValue = React.useCallback(
    (next: string) => {
      if (valueProp === undefined) setUncontrolledValue(next)
      onValueChange?.(next)
    },
    [onValueChange, valueProp]
  )

  const search = React.useRef<CommandSearchHandle | null>(null)
  const pageMeta = React.useRef(new Map<string, CommandPageMeta>())
  const [, refreshMeta] = React.useReducer((count: number) => count + 1, 0)

  const commit = (next: readonly CommandPageEntry[]) => {
    entries.current = [...next]
    const names = next.map((entry) => entry.page)
    if (pagesProp === undefined) setUncontrolledPages(names)
    onPagesChange?.(names)
  }

  const openPage = (page: string, opener?: string) => {
    const next = openCommandPage(stack, {
      page,
      value: opener ?? value,
      search: search.current?.get() ?? "",
    })
    if (next === stack) return
    commit(next)
    search.current?.set("")
    // No value, so cmdk highlights the page's first row as it mounts.
    setValue("")
  }

  const goBack = () => {
    const { stack: next, restored } = closeCommandPage(stack)
    if (!restored) return
    commit(next)
    search.current?.set(restored.search)
    // The row that opened the page takes the highlight back.
    setValue(restored.value)
  }

  const [selectedPage, setSelectedPage] = React.useState<string>()
  React.useLayoutEffect(() => {
    // By value: cmdk marks the row aria-selected a render later.
    const selected = value
      ? rootRef.current?.querySelector(
          `${COMMAND_ITEMS}[data-value="${CSS.escape(value)}"]`
        )
      : null
    setSelectedPage(selected?.getAttribute("data-page") ?? undefined)
  }, [value, pages])

  // cmdk names the active row on the search and the list from its own
  // state, which lags a value set from outside (a page opening, a parent's
  // `value`); name it from the row the highlight is on.
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const root = rootRef.current
      const selected = root?.querySelector(
        `${COMMAND_ITEMS}[aria-selected="true"]`
      )
      for (const element of root?.querySelectorAll(
        "[cmdk-input], [cmdk-list]"
      ) ?? []) {
        if (selected?.id)
          element.setAttribute("aria-activedescendant", selected.id)
        else element.removeAttribute("aria-activedescendant")
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [value, pages])

  const state: CommandState = {
    pages,
    loading,
    selectedPage,
    openPage,
    goBack,
    getPageMeta: (page) => pageMeta.current.get(page),
    registerPage: (page, meta) => {
      const previous = pageMeta.current.get(page)
      pageMeta.current.set(page, meta)
      if (previous?.title !== meta.title) refreshMeta()
    },
    registerSearch: (handle) => {
      search.current = handle
    },
  }

  const current = pages.at(-1)

  return (
    <CommandContext value={state}>
      <CommandPrimitive
        data-slot="command"
        data-size={size}
        data-page={current}
        aria-busy={loading || undefined}
        ref={mergedRef}
        value={value}
        onValueChange={setValue}
        className={cn(
          "cn-command group/command flex size-full flex-col overflow-hidden",
          className
        )}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.defaultPrevented) return
          const root = rootRef.current
          const input = root?.querySelector<HTMLInputElement>("[cmdk-input]")
          const selected = root?.querySelector(
            `${COMMAND_ITEMS}[aria-selected="true"]`
          )
          const text = input?.value ?? ""
          const action = getCommandKeyAction({
            key: event.key,
            shiftKey: event.shiftKey,
            altKey: event.altKey,
            metaKey: event.metaKey,
            ctrlKey: event.ctrlKey,
            isComposing: isImeComposing(event.nativeEvent),
            search: text,
            caretAtEnd:
              !input ||
              (input.selectionStart === text.length &&
                input.selectionEnd === text.length),
            depth: pages.length,
            selectedPage: selected?.getAttribute("data-page") ?? undefined,
          })
          if (!action) return
          event.preventDefault()
          if (action.type === "open") {
            openPage(
              action.page,
              selected?.getAttribute("data-value") ?? undefined
            )
            return
          }
          // Escape inside a page goes back; the dialog around must not close.
          if (dialog) dialog.backEvent.current = event.nativeEvent
          event.stopPropagation()
          goBack()
        }}
        {...props}
      >
        {children}
        <span role="status" aria-live="polite" className="sr-only">
          {current ? pageTitle(current, pageMeta.current.get(current)) : ""}
        </span>
      </CommandPrimitive>
    </CommandContext>
  )
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = false,
  onOpenChange,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
  children: React.ReactNode
}) {
  const backEvent = React.useRef<Event | null>(null)
  const dialog = React.useMemo(() => ({ backEvent }), [])
  // Parts placed straight in the dialog get the Command they need.
  const hasCommand = React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === Command
  )
  return (
    <Dialog
      onOpenChange={(open, details) => {
        if (!open && details.event && details.event === backEvent.current) {
          details.cancel()
          return
        }
        onOpenChange?.(open, details)
      }}
      {...props}
    >
      <DialogContent
        data-command-dialog=""
        className={cn(
          "cn-command-dialog group/command-dialog overflow-hidden p-0",
          className
        )}
        showCloseButton={showCloseButton}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <CommandDialogContext value={dialog}>
          {hasCommand ? children : <Command>{children}</Command>}
        </CommandDialogContext>
      </DialogContent>
    </Dialog>
  )
}

function CommandInput({
  className,
  value,
  onValueChange,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  const state = useCommandState()
  const [uncontrolled, setUncontrolled] = React.useState("")
  const search = value ?? uncontrolled
  const latest = React.useRef(search)
  const setSearch = React.useCallback(
    (next: string) => {
      latest.current = next
      if (value === undefined) setUncontrolled(next)
      onValueChange?.(next)
    },
    [onValueChange, value]
  )
  React.useLayoutEffect(() => {
    latest.current = search
  })
  const register = state?.registerSearch
  React.useLayoutEffect(() => {
    register?.({ get: () => latest.current, set: setSearch })
    return () => register?.(null)
  }, [register, setSearch])

  const page = state?.pages.at(-1)
  const meta = page ? state?.getPageMeta(page) : undefined

  return (
    <div data-slot="command-input-wrapper" className="cn-command-input-wrapper">
      <div
        data-slot="command-input-group"
        className="cn-command-input-group flex items-center"
      >
        <span
          data-slot="command-input-icon"
          data-page={page}
          aria-hidden
          className="cn-command-input-icon-frame grid shrink-0 place-items-center *:col-start-1 *:row-start-1"
        >
          {page && meta?.icon ? (
            <span key={page} className="cn-command-input-page-icon contents">
              {meta.icon}
            </span>
          ) : (
            <IconPlaceholder
              lucide="SearchIcon"
              tabler="IconSearch"
              hugeicons="SearchIcon"
              phosphor="MagnifyingGlassIcon"
              remixicon="RiSearchLine"
              className="cn-command-input-icon"
            />
          )}
        </span>
        {page ? (
          <button
            type="button"
            data-slot="command-input-page"
            aria-label={`Back from ${pageTitle(page, meta)}`}
            className="cn-command-input-page inline-flex shrink-0 items-center"
            onClick={() => state?.goBack()}
          >
            {pageTitle(page, meta)}
          </button>
        ) : null}
        <CommandPrimitive.Input
          data-slot="command-input"
          value={search}
          onValueChange={setSearch}
          className={cn(
            "cn-command-input min-w-0 flex-1 outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
            className
          )}
          {...props}
        />
        {/* A menu that loads keeps the spinner's place, so the text you type
            doesn't lose and regain it on every search. */}
        {state?.loading === undefined ? null : (
          <span
            data-slot="command-input-spinner"
            className="cn-command-input-spinner grid shrink-0 place-items-center"
          >
            {state.loading ? <Spinner aria-hidden /> : null}
          </span>
        )}
      </div>
    </div>
  )
}

function readMotion(element: Element, role: string) {
  const style = getComputedStyle(element)
  const duration = parseFloat(style.getPropertyValue(`--motion-${role}`))
  const scale = parseFloat(style.getPropertyValue("--motion-scale"))
  return {
    duration:
      (Number.isFinite(duration) ? duration : 0) *
      (Number.isFinite(scale) ? scale : 1),
    easing: style.getPropertyValue("--motion-ease-enter").trim() || "ease-out",
  }
}

function CommandList({
  className,
  children,
  label,
  ref,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.List>) {
  const state = useCommandState()
  const listRef = React.useRef<HTMLDivElement>(null)
  const fluid = useFluidHover<HTMLDivElement>({
    items: COMMAND_ITEMS,
    disabled: COMMAND_DISABLED,
    highlighted: '[data-selected="true"]',
  })
  const mergedRef = useMergedRef(fluid.attach, listRef, ref)
  const pages = state?.pages ?? []
  const page = pages.at(-1)
  const meta = page ? state?.getPageMeta(page) : undefined

  // cmdk measures the rows a frame late; measuring now lets the height
  // transition start from the first frame (the dialog's reveal). Outside a
  // revealing dialog the heights the list settles on as it mounts land at
  // once (data-instant), or it would ease from its natural height to the
  // same one, or from the empty row's to the rows'. cmdk writes each in the
  // frame after it measures, so the hold lasts until three frames pass with
  // no write.
  React.useLayoutEffect(() => {
    const list = listRef.current
    const sizer = list?.querySelector<HTMLElement>("[cmdk-list-sizer]")
    if (!list || !sizer) return
    list.style.setProperty("--cmdk-list-height", `${sizer.offsetHeight}px`)
    if (list.closest("[data-starting-style]")) return
    let frame = 0
    const release = (frames: number) => {
      frame = requestAnimationFrame(() => {
        if (frames > 1) return release(frames - 1)
        observer.disconnect()
        list.removeAttribute("data-instant")
      })
    }
    const hold = () => {
      list.setAttribute("data-instant", "")
      cancelAnimationFrame(frame)
      release(3)
    }
    const observer = new MutationObserver(hold)
    observer.observe(list, { attributeFilter: ["style"] })
    hold()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      list.removeAttribute("data-instant")
    }
  }, [])

  // A page slides in from the side it lies on: forward from the end, back
  // from the start. Reduce Motion keeps the fade.
  const depth = pages.length
  const pageKey = pages.join("\u0000")
  const previous = React.useRef({ depth, pageKey })
  React.useLayoutEffect(() => {
    const before = previous.current
    previous.current = { depth, pageKey }
    if (before.pageKey === pageKey) return
    const list = listRef.current
    const sizer = list?.querySelector<HTMLElement>("[cmdk-list-sizer]")
    if (!list || !sizer || typeof sizer.animate !== "function") return
    const { duration, easing } = readMotion(list, "popup")
    if (duration <= 0 || isMotionReduced()) return
    const shift = depth >= before.depth ? 1 : -1
    sizer.animate(
      [
        {
          opacity: 0,
          transform: `translateX(calc(var(--density-12) * ${shift}))`,
        },
        { opacity: 1, transform: "none" },
      ],
      { duration, easing }
    )
  }, [depth, pageKey])

  return (
    <CommandPrimitive.List
      data-slot="command-list"
      label={label ?? (page ? pageTitle(page, meta) : undefined)}
      className={cn(
        "cn-command-list overflow-x-hidden overflow-y-auto",
        className
      )}
      ref={mergedRef}
      {...fluid.props}
      {...props}
    >
      <FluidHoverHighlight hover={fluid.hover} />
      {children}
    </CommandPrimitive.List>
  )
}

function CommandPage({
  name,
  title,
  icon,
  children,
}: {
  /** What a CommandItem's `page` opens. */
  name: string
  /** Shown in the search field while the page is open; the name when left out. */
  title?: string
  /** Takes the search icon's place while the page is open. */
  icon?: React.ReactNode
  children?: React.ReactNode
}) {
  const state = useCommandState()
  const register = state?.registerPage
  React.useLayoutEffect(() => {
    register?.(name, { title, icon })
  })
  if (state?.pages.at(-1) !== name) return null
  return <CommandPageScope value={name}>{children}</CommandPageScope>
}

function CommandEmpty({
  className,
  icon,
  description,
  children = "No results found.",
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty> & {
  /** Drawn in a tile above the message; `null` leaves it out. */
  icon?: React.ReactNode
  /** A suggestion under the message. */
  description?: React.ReactNode
}) {
  const state = useCommandState()
  const isCounted = useIsCounted()
  if (state?.loading) return null
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      data-uncounted={isCounted ? undefined : ""}
      className={cn(
        // Uncounted, a menu isn't empty when rows come after the message.
        "cn-command-empty flex flex-col items-center text-center data-uncounted:has-[~[data-slot=command-group],~[data-slot=command-item]]:hidden",
        className
      )}
      {...props}
    >
      {icon === null ? null : (
        <span
          data-slot="command-empty-icon"
          aria-hidden
          className="cn-command-empty-icon grid place-items-center"
        >
          {icon ?? (
            <IconPlaceholder
              lucide="SearchXIcon"
              tabler="IconSearchOff"
              hugeicons="SearchRemoveIcon"
              phosphor="MagnifyingGlassMinusIcon"
              remixicon="RiSearchLine"
            />
          )}
        </span>
      )}
      <span data-slot="command-empty-title" className="cn-command-empty-title">
        {children}
      </span>
      {description ? (
        <span
          data-slot="command-empty-description"
          className="cn-command-empty-description"
        >
          {description}
        </span>
      ) : null}
    </CommandPrimitive.Empty>
  )
}

function CommandLoading({
  className,
  rows = 3,
  label = "Loading results",
  ...props
}: Omit<React.ComponentProps<typeof CommandPrimitive.Loading>, "children"> & {
  /** Skeleton rows to draw. */
  rows?: number
}) {
  const state = useCommandState()
  if (!state?.loading) return null
  return (
    <CommandPrimitive.Loading
      data-slot="command-loading"
      label={label}
      className={cn("cn-command-loading flex flex-col", className)}
      {...props}
    >
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          data-slot="command-loading-row"
          className="cn-command-loading-row flex items-center"
        >
          <Skeleton className="cn-command-loading-icon shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col">
            <Skeleton
              className="cn-command-loading-title"
              // Rows of varied length read as text, not a table.
              style={{ width: `${[56, 72, 44, 64][index % 4]}%` }}
            />
          </div>
        </div>
      ))}
    </CommandPrimitive.Loading>
  )
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  if (useHiddenByPage()) return null
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn("cn-command-group", className)}
      {...props}
    />
  )
}

function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  if (useHiddenByPage()) return null
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      aria-hidden="true"
      className={cn("cn-command-separator", className)}
      {...props}
    />
  )
}

function CommandItem({
  className,
  children,
  page,
  onSelect,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item> & {
  /** A CommandPage to open: on Enter or a click when there's no `onSelect`, and on Tab or Right arrow. */
  page?: string
}) {
  const state = useCommandState()
  const hidden = useHiddenByPage()
  if (hidden) return null
  const openPage = state?.openPage
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      data-page={page}
      onSelect={
        onSelect ??
        (page && openPage ? (value) => openPage(page, value) : undefined)
      }
      className={cn(
        "cn-command-item group/command-item data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        className
      )}
      {...props}
    >
      {children}
      {page ? (
        <IconPlaceholder
          lucide="ChevronRightIcon"
          tabler="IconChevronRight"
          hugeicons="ArrowRight01Icon"
          phosphor="CaretRightIcon"
          remixicon="RiArrowRightSLine"
          className="cn-command-item-chevron cn-rtl-flip"
        />
      ) : (
        <IconPlaceholder
          lucide="CheckIcon"
          tabler="IconCheck"
          hugeicons="Tick02Icon"
          phosphor="CheckIcon"
          remixicon="RiCheckLine"
          className="cn-command-item-indicator opacity-0 group-has-data-[slot=command-shortcut]/command-item:hidden group-data-[checked=true]/command-item:opacity-100"
        />
      )}
    </CommandPrimitive.Item>
  )
}

function CommandItemIcon({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-item-icon"
      aria-hidden
      className={cn(
        "cn-command-item-icon grid shrink-0 place-items-center overflow-hidden",
        className
      )}
      {...props}
    />
  )
}

function CommandItemContent({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-item-content"
      className={cn(
        "cn-command-item-content flex min-w-0 flex-1 flex-col",
        className
      )}
      {...props}
    />
  )
}

function CommandItemTitle({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-item-title"
      className={cn("cn-command-item-title truncate", className)}
      {...props}
    />
  )
}

function CommandItemDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="command-item-description"
      className={cn("cn-command-item-description truncate", className)}
      {...props}
    />
  )
}

function CommandShortcut({
  className,
  keys,
  children,
  ...props
}: React.ComponentProps<"span"> & {
  /** Drawn as keycaps, one per key: `["⌘", "K"]`. */
  keys?: readonly string[]
}) {
  return (
    <span
      data-slot="command-shortcut"
      data-keys={keys ? "" : undefined}
      className={cn("cn-command-shortcut inline-flex items-center", className)}
      {...props}
    >
      {keys?.map((key, index) => (
        <Kbd key={`${key}-${index}`}>{key}</Kbd>
      ))}
      {children}
    </span>
  )
}

const HINT_KEYS: Record<CommandHint, string[]> = {
  navigate: ["↑", "↓"],
  select: ["↵"],
  open: ["Tab"],
  back: ["Esc"],
  close: ["Esc"],
}

const HINT_LABELS: Record<CommandHint, string> = {
  navigate: "Navigate",
  select: "Select",
  open: "Open",
  back: "Back",
  close: "Close",
}

function CommandFooter({
  className,
  children,
  hints = true,
  labels,
  ...props
}: React.ComponentProps<"div"> & {
  /** Lists the keys that work where the palette is; `false` leaves only your content. */
  hints?: boolean
  /** Replaces the hint labels, for another language. */
  labels?: Partial<Record<CommandHint, string>>
}) {
  const state = useCommandState()
  const dialog = React.use(CommandDialogContext)
  const shown = hints
    ? getCommandHints({
        depth: state?.pages.length ?? 0,
        inDialog: dialog !== null,
        selectedHasPage: state?.selectedPage !== undefined,
      })
    : []
  return (
    <div
      data-slot="command-footer"
      className={cn("cn-command-footer flex items-center", className)}
      {...props}
    >
      <div
        data-slot="command-footer-content"
        className="cn-command-footer-content flex min-w-0 flex-1 items-center"
      >
        {children}
      </div>
      {shown.length > 0 ? (
        <ul
          data-slot="command-footer-hints"
          aria-label="Keyboard shortcuts"
          className="cn-command-footer-hints shrink-0 items-center"
        >
          {shown.map((hint) => (
            <li
              key={hint}
              data-hint={hint}
              className="cn-command-footer-hint flex items-center"
            >
              <span className="cn-command-footer-keys inline-flex items-center">
                {HINT_KEYS[hint].map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
              {labels?.[hint] ?? HINT_LABELS[hint]}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandLoading,
  CommandGroup,
  CommandItem,
  CommandItemIcon,
  CommandItemContent,
  CommandItemTitle,
  CommandItemDescription,
  CommandPage,
  CommandShortcut,
  CommandSeparator,
  CommandFooter,
}
