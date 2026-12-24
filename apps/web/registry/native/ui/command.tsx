import * as React from "react"
import {
  CheckIcon,
  ChevronRightIcon,
  IconProvider,
  SearchIcon,
  SearchXIcon,
} from "@fabricator-ui/icons-react-native"
import { useControllableState } from "@rn-primitives/hooks"
import { cn } from "cn"
import {
  BackHandler,
  type GestureResponderEvent,
  Pressable,
  type ScrollView,
  TextInput,
  View,
} from "react-native"
import Animated, {
  LinearTransition,
  ReduceMotion,
} from "react-native-reanimated"

import {
  closeCommandPage,
  type CommandPageEntry,
  openCommandPage,
} from "@/registry/fabricator/shared/lib/command-model"
import { useFeedback } from "@/registry/native/lib/feedback"
import {
  type CommandFilter,
  type CommandSnapshot,
  createCommandStore,
  getChildrenText,
} from "@/registry/native/lib/filter-model"
import {
  FluidHoverScrollList,
  useFluidRow,
} from "@/registry/native/lib/fluid-hover"
import { useIconStroke, useMarkIcon } from "@/registry/native/lib/icon-stroke"
import { useMotion } from "@/registry/native/lib/motion"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import { Kbd } from "@/registry/native/ui/kbd"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Spinner } from "@/registry/native/ui/spinner"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// cmdk's parts and props on a filtered list. There's no keyboard to move through
// it, so an item's `data-selected` is the last one pressed. A row with `page`
// opens a CommandPage in place; the search field's back chip, or Android's
// back button, returns to the row's level with the search it had.

type CommandStore = ReturnType<typeof createCommandStore>

type CommandPageMeta = { title?: string; icon?: React.ReactNode }

type CommandSearchHandle = {
  get: () => string
  set: (search: string) => void
}

type CommandState = {
  store: CommandStore
  selectedValue: string | undefined
  setSelectedValue: (value: string) => void
  pages: readonly string[]
  /** Undefined for a menu that never loads. */
  loading: boolean | undefined
  openPage: (page: string, opener?: string) => void
  goBack: () => void
  getPageMeta: (page: string) => CommandPageMeta | undefined
  registerPage: (page: string, meta: CommandPageMeta) => void
  registerSearch: (search: CommandSearchHandle | null) => void
}

const CommandContext = React.createContext<CommandState | null>(null)
const CommandGroupContext = React.createContext<string | undefined>(undefined)
// The page a part was declared in; null for the root.
const CommandPageScope = React.createContext<string | null>(null)

/** True while a part declared at the root should hide because a page is open. */
function useHiddenByPage() {
  const state = React.use(CommandContext)
  const scope = React.use(CommandPageScope)
  return scope === null && (state?.pages.length ?? 0) > 0
}

function pageTitle(page: string, meta: CommandPageMeta | undefined) {
  return meta?.title ?? page.charAt(0).toUpperCase() + page.slice(1)
}

function useCommand() {
  const context = React.use(CommandContext)
  if (!context) {
    throw new Error("Command parts must be used within a <Command />")
  }
  return context
}

function useCommandSelector<TValue>(
  store: CommandStore,
  selector: (snapshot: CommandSnapshot) => TValue
) {
  const subscribe = React.useCallback(
    (listener: () => void) => store.subscribe(listener),
    [store]
  )
  return React.useSyncExternalStore(subscribe, () =>
    selector(store.getSnapshot())
  )
}

function Command({
  className,
  children,
  label,
  shouldFilter = true,
  filter,
  value,
  defaultValue,
  onValueChange,
  size = "default",
  pages: pagesProp,
  defaultPages,
  onPagesChange,
  loading,
  loop: _loop,
  disablePointerSelection: _disablePointerSelection,
  vimBindings: _vimBindings,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Accessible name for the menu. */
  label?: string
  shouldFilter?: boolean
  /** Scores an item against the search: 0 hides it. */
  filter?: CommandFilter
  /** The selected item. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** Pins a density: `sm` compact, `lg` spacious; the default follows the region. */
  size?: "sm" | "default" | "lg"
  /** The open pages, root first: `[]` at the root. */
  pages?: string[]
  defaultPages?: string[]
  onPagesChange?: (pages: string[]) => void
  /** Results are on their way: the search shows a spinner, CommandLoading its rows, and CommandEmpty waits. */
  loading?: boolean
  /** Keyboard only on the website. Accepted, and changes nothing here. */
  loop?: boolean
  disablePointerSelection?: boolean
  vimBindings?: boolean
}) {
  const [store] = React.useState(createCommandStore)
  const [selectedValue, setSelectedValue] = useControllableState({
    prop: value,
    defaultProp: defaultValue,
    onChange: onValueChange,
  })
  React.useLayoutEffect(() => {
    store.configure({ filter, shouldFilter })
  }, [filter, shouldFilter, store])

  const [uncontrolledPages, setUncontrolledPages] = React.useState<string[]>(
    () => defaultPages ?? []
  )
  const pages = pagesProp ?? uncontrolledPages
  const entries = React.useRef<CommandPageEntry[]>([])
  const stack = pages.map((page, index): CommandPageEntry =>
    entries.current[index]?.page === page
      ? entries.current[index]
      : { page, value: "", search: "" }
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
      value: opener ?? selectedValue ?? "",
      search: search.current?.get() ?? "",
    })
    if (next === stack) return
    commit(next)
    search.current?.set("")
  }
  const goBack = () => {
    const { stack: next, restored } = closeCommandPage(stack)
    if (!restored) return
    commit(next)
    search.current?.set(restored.search)
    if (restored.value) setSelectedValue(restored.value)
  }

  // Android's back button leaves a page before it closes the dialog.
  const goBackRef = React.useRef(goBack)
  React.useLayoutEffect(() => {
    goBackRef.current = goBack
  })
  const depth = pages.length
  React.useEffect(() => {
    if (depth === 0) return
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        goBackRef.current()
        return true
      }
    )
    return () => subscription.remove()
  }, [depth])

  const state: CommandState = {
    store,
    selectedValue,
    setSelectedValue: (next: string) => setSelectedValue(next),
    pages,
    loading,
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
  const { density } = useControlSize(size === "default" ? undefined : size)
  const current = pages.at(-1)
  const content = (
    <CommandContext value={state}>
      <TextStyle className="cn-command-text">
        <View
          data-slot="command"
          data-size={size}
          data-page={current}
          accessibilityLabel={label}
          aria-busy={loading || undefined}
          className={cn(
            "cn-command size-full flex-col overflow-hidden",
            className
          )}
          {...props}
        >
          {renderTextChildren(children)}
        </View>
      </TextStyle>
    </CommandContext>
  )
  return density ? (
    <DensityScope density={density}>{content}</DensityScope>
  ) : (
    content
  )
}

function CommandDialog({
  title = "Command Palette",
  description = "Search for a command to run...",
  children,
  className,
  showCloseButton = false,
  ...props
}: Omit<React.ComponentProps<typeof Dialog>, "children"> & {
  title?: string
  description?: string
  className?: string
  showCloseButton?: boolean
  children: React.ReactNode
}) {
  return (
    <Dialog {...props}>
      <DialogContent
        className={cn("cn-command-dialog overflow-hidden p-0", className)}
        showCloseButton={showCloseButton}
      >
        <DialogHeader className="absolute size-0 overflow-hidden">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {React.Children.toArray(children).some(
          (child) => React.isValidElement(child) && child.type === Command
        ) ? (
          children
        ) : (
          <Command className="h-auto bg-transparent">{children}</Command>
        )}
      </DialogContent>
    </Dialog>
  )
}

function CommandInput({
  className,
  value,
  defaultValue,
  onValueChange,
  ...props
}: Omit<
  React.ComponentProps<typeof TextInput>,
  "value" | "defaultValue" | "onChangeText"
> & {
  /** The search. */
  value?: string
  defaultValue?: string
  onValueChange?: (search: string) => void
}) {
  const state = useCommand()
  const { store } = state
  const [search = "", setSearch] = useControllableState({
    prop: value,
    defaultProp: defaultValue ?? "",
    onChange: onValueChange,
  })
  React.useLayoutEffect(() => {
    store.setQuery(search)
  }, [search, store])
  const latest = React.useRef(search)
  React.useLayoutEffect(() => {
    latest.current = search
  })
  const register = state.registerSearch
  React.useLayoutEffect(() => {
    register({ get: () => latest.current, set: setSearch })
    return () => register(null)
  }, [register, setSearch])
  const page = state.pages.at(-1)
  const meta = page ? state.getPageMeta(page) : undefined
  return (
    <View
      data-slot="command-input-wrapper"
      className="cn-command-input-wrapper"
    >
      <View
        data-slot="command-input-group"
        className="cn-command-input-group flex-row items-center"
      >
        <TextStyle className="cn-command-input-icon">
          <View
            data-slot="command-input-icon"
            aria-hidden
            className="cn-command-input-icon-frame"
          >
            {page && meta?.icon ? (
              <View key={page} className="cn-command-input-page-icon">
                {meta.icon}
              </View>
            ) : (
              <SearchIcon aria-hidden />
            )}
          </View>
        </TextStyle>
        {page ? (
          <Pressable
            data-slot="command-input-page"
            role="button"
            accessibilityLabel={`Back from ${pageTitle(page, meta)}`}
            onPress={() => state.goBack()}
            className="cn-command-input-page flex-row items-center"
          >
            <Text className="cn-command-input-page-text">
              {pageTitle(page, meta)}
            </Text>
          </Pressable>
        ) : null}
        <TextInput
          data-slot="command-input"
          role="searchbox"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          placeholderTextColorClassName="accent-muted-foreground"
          selectionColorClassName="accent-primary"
          value={search}
          onChangeText={setSearch}
          className={cn("cn-command-input min-w-0 flex-1", className)}
          {...props}
        />
        {/* A menu that loads keeps the spinner's place, so the text you type
            doesn't lose and regain it on every search. */}
        {state.loading === undefined ? null : (
          <View
            data-slot="command-input-spinner"
            className="cn-command-input-spinner"
          >
            {state.loading ? <Spinner aria-hidden /> : null}
          </View>
        )}
      </View>
    </View>
  )
}

function CommandList({
  className,
  children,
  label,
  ...props
}: React.ComponentProps<typeof ScrollView> & {
  /** Accessible name for the list. */
  label?: string
}) {
  const { pages, getPageMeta } = useCommand()
  const page = pages.at(-1)
  const motion = useMotion("disclosure")
  // The list's height follows its rows, as on the website.
  return (
    <Animated.View
      layout={
        motion.isReduced
          ? undefined
          : LinearTransition.duration(motion.enterMs)
              .easing(motion.moveEasing)
              .reduceMotion(ReduceMotion.Never)
      }
      className="shrink overflow-hidden"
    >
      <FluidHoverScrollList
        data-slot="command-list"
        role="list"
        accessibilityLabel={
          label ?? (page ? pageTitle(page, getPageMeta(page)) : undefined)
        }
        nestedScrollEnabled
        className={cn("cn-command-list grow-0", className)}
        {...props}
      >
        {renderTextChildren(children)}
      </FluidHoverScrollList>
    </Animated.View>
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
  const { pages, registerPage } = useCommand()
  React.useLayoutEffect(() => {
    registerPage(name, { title, icon })
  })
  if (pages.at(-1) !== name) return null
  return (
    <CommandPageScope value={name}>
      {renderTextChildren(children)}
    </CommandPageScope>
  )
}

function CommandEmpty({
  className,
  icon,
  description,
  children = "No results found.",
  ...props
}: React.ComponentProps<typeof View> & {
  /** Drawn in a tile above the message; `null` leaves it out. */
  icon?: React.ReactNode
  /** A suggestion under the message. */
  description?: React.ReactNode
}) {
  const { store, loading } = useCommand()
  const isEmpty = useCommandSelector(store, (snapshot) => snapshot.count === 0)
  if (!isEmpty || loading) return null
  return (
    <View
      data-slot="command-empty"
      role="status"
      className={cn("cn-command-empty items-center", className)}
      {...props}
    >
      {icon === null ? null : (
        <TextStyle className="cn-command-empty-icon-text">
          <View
            data-slot="command-empty-icon"
            aria-hidden
            className="cn-command-empty-icon items-center justify-center"
          >
            {icon ?? <SearchXIcon aria-hidden />}
          </View>
        </TextStyle>
      )}
      <Text data-slot="command-empty-title" className="cn-command-empty-title">
        {children}
      </Text>
      {description ? (
        <Text
          data-slot="command-empty-description"
          className="cn-command-empty-description"
        >
          {description}
        </Text>
      ) : null}
    </View>
  )
}

function CommandLoading({
  className,
  rows = 3,
  label = "Loading results",
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** Skeleton rows to draw. */
  rows?: number
  label?: string
}) {
  const { loading } = useCommand()
  if (!loading) return null
  return (
    <View
      data-slot="command-loading"
      role="progressbar"
      accessibilityLabel={label}
      className={cn("cn-command-loading flex-col", className)}
      {...props}
    >
      {Array.from({ length: rows }, (_, index) => (
        <View
          key={index}
          data-slot="command-loading-row"
          className="cn-command-loading-row flex-row items-center"
        >
          <Skeleton className="cn-command-loading-icon" />
          <View className="min-w-0 flex-1">
            <Skeleton
              className="cn-command-loading-title"
              style={{ width: `${[56, 72, 44, 64][index % 4]}%` }}
            />
          </View>
        </View>
      ))}
    </View>
  )
}

function CommandGroup({
  className,
  children,
  heading,
  value,
  forceMount = false,
  ...props
}: React.ComponentProps<typeof View> & {
  heading?: React.ReactNode
  value?: string
  forceMount?: boolean
}) {
  const { store } = useCommand()
  const id = React.useId()
  const isHidden = useCommandSelector(
    store,
    (snapshot) =>
      !forceMount && snapshot.query !== "" && !snapshot.groupCounts.get(id)
  )
  // A root group leaves while a page is open, its rows with it.
  if (useHiddenByPage()) return null
  // Hidden, its items stay mounted: they're what counts for the next search.
  return (
    <CommandGroupContext value={id}>
      <View
        data-slot="command-group"
        role="group"
        accessibilityLabel={
          value ?? (typeof heading === "string" ? heading : undefined)
        }
        className={cn("cn-command-group", isHidden && "hidden", className)}
        {...props}
      >
        {heading ? (
          <TextStyle className="cn-command-group-heading-text">
            <View className="cn-command-group-heading flex-row items-center">
              {renderTextChildren(heading)}
            </View>
          </TextStyle>
        ) : null}
        {renderTextChildren(children)}
      </View>
    </CommandGroupContext>
  )
}

function CommandSeparator({
  className,
  alwaysRender = false,
  ...props
}: React.ComponentProps<typeof View> & { alwaysRender?: boolean }) {
  const { store } = useCommand()
  const isSearching = useCommandSelector(
    store,
    (snapshot) => snapshot.query !== ""
  )
  const isHiddenByPage = useHiddenByPage()
  if (isHiddenByPage || (isSearching && !alwaysRender)) return null
  return (
    <View
      data-slot="command-separator"
      aria-hidden={true}
      role="separator"
      className={cn("cn-command-separator", className)}
      {...props}
    />
  )
}

type CommandItemProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children" | "onPress"
> & {
  children?: React.ReactNode
  /** What the search matches; its text when left out. */
  value?: string
  keywords?: readonly string[]
  onSelect?: (value: string) => void
  /** After a drag, letting go over the row runs this with no press to pass on. */
  onPress?: (event?: GestureResponderEvent) => void
  forceMount?: boolean
  "data-checked"?: boolean | "true" | "false"
  /** A CommandPage to open when the row is pressed and has no `onSelect`. */
  page?: string
}

function CommandItem(props: CommandItemProps) {
  // A root row leaves while a page is open, and stops counting for the search.
  if (useHiddenByPage()) return null
  return <CommandItemEntry {...props} />
}

function CommandItemEntry({
  value,
  keywords,
  forceMount = false,
  ...props
}: CommandItemProps) {
  const { store } = useCommand()
  const groupId = React.use(CommandGroupContext)
  const id = React.useId()
  const itemValue = (value ?? getChildrenText(props.children)).trim()
  const keywordKey = keywords?.join("\n")
  const itemKeywords = React.useMemo(
    () => keywordKey?.split("\n"),
    [keywordKey]
  )
  React.useLayoutEffect(
    () =>
      store.register({
        id,
        value: itemValue,
        keywords: itemKeywords,
        groupId,
      }),
    [groupId, id, itemKeywords, itemValue, store]
  )
  const subscribe = React.useCallback(
    (listener: () => void) => store.subscribe(listener),
    [store]
  )
  const isVisible = React.useSyncExternalStore(
    subscribe,
    () => forceMount || store.isItemVisible(id)
  )
  if (!isVisible) return null
  return <CommandItemRow itemValue={itemValue} {...props} />
}

// CommandItem stays mounted while it's filtered out, to count for the next search.
// This unmounts, so a row that isn't showing leaves the highlight's rows.
function CommandItemRow({
  className,
  children,
  itemValue,
  disabled,
  onSelect,
  onPress,
  page,
  "data-checked": checked,
  ...props
}: Omit<CommandItemProps, "value" | "keywords" | "forceMount"> & {
  itemValue: string
}) {
  const { selectedValue, setSelectedValue, openPage } = useCommand()
  const feedback = useFeedback()
  const select = (value: string) => {
    if (onSelect) onSelect(value)
    else if (page) openPage(page, value)
  }
  const { isLit, rowProps } = useFluidRow({
    ...props,
    disabled,
    onActivate: () => {
      feedback("pick")
      setSelectedValue(itemValue)
      select(itemValue)
      onPress?.()
    },
  })
  const isChecked = checked === true || checked === "true"
  const markIcon = useMarkIcon()
  const hasShortcut = React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === CommandShortcut
  )
  return (
    <Pressable
      data-slot="command-item"
      data-page={page}
      data-selected={selectedValue === itemValue}
      data-checked={isChecked}
      data-disabled={Boolean(disabled)}
      data-lit={isLit}
      role="option"
      aria-selected={isChecked}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      onPress={(event) => {
        feedback("pick")
        setSelectedValue(itemValue)
        select(itemValue)
        onPress?.(event)
      }}
      className={cn(
        "cn-command-item relative flex-row items-center disabled:opacity-50",
        className
      )}
      {...props}
      {...rowProps}
    >
      <TextStyle
        eases
        className={
          isChecked
            ? cn("cn-command-item-text-checked")
            : isLit
              ? cn("cn-command-item-text-lit")
              : cn("cn-command-item-text")
        }
      >
        <IconProvider strokeWidth={useIconStroke(isLit)}>
          {renderTextChildren(children)}
          {page ? (
            <View className="cn-command-item-chevron">
              <ChevronRightIcon {...markIcon} aria-hidden />
            </View>
          ) : (
            !hasShortcut && (
              <View
                data-checked={isChecked}
                className="cn-command-item-indicator"
              >
                <CheckIcon {...markIcon} aria-hidden />
              </View>
            )
          )}
        </IconProvider>
      </TextStyle>
    </Pressable>
  )
}

function CommandItemIcon({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <TextStyle className="cn-command-item-icon-text">
      <View
        data-slot="command-item-icon"
        aria-hidden
        className={cn(
          "cn-command-item-icon items-center justify-center overflow-hidden",
          className
        )}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </TextStyle>
  )
}

function CommandItemContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="command-item-content"
      className={cn(
        "cn-command-item-content min-w-0 flex-1 flex-col",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function CommandItemTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="command-item-title"
      numberOfLines={1}
      className={cn("cn-command-item-title", className)}
      {...props}
    />
  )
}

function CommandItemDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="command-item-description"
      numberOfLines={1}
      className={cn("cn-command-item-description", className)}
      {...props}
    />
  )
}

function CommandShortcut({
  className,
  keys,
  children,
  ...props
}: React.ComponentProps<typeof Text> & {
  /** Drawn as keycaps, one per key: `["⌘", "K"]`. They wait for a tablet. */
  keys?: readonly string[]
}) {
  if (keys) {
    return (
      <View
        data-slot="command-shortcut"
        data-keys=""
        className={cn(
          "cn-command-shortcut-keys flex-row items-center",
          className
        )}
      >
        {keys.map((key, index) => (
          <Kbd key={`${key}-${index}`}>{key}</Kbd>
        ))}
      </View>
    )
  }
  return (
    <Text
      data-slot="command-shortcut"
      className={cn("cn-command-shortcut", className)}
      {...props}
    >
      {children}
    </Text>
  )
}

// Key hints have no keys to name on a touch screen: the footer holds only
// your content here (parity-exceptions.json).
function CommandFooter({
  className,
  children,
  hints: _hints,
  labels: _labels,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Keyboard only on the website. Accepted, and changes nothing here. */
  hints?: boolean
  labels?: Partial<Record<string, string>>
}) {
  return (
    <TextStyle className="cn-command-footer-text">
      <View
        data-slot="command-footer"
        className={cn("cn-command-footer flex-row items-center", className)}
        {...props}
      >
        <View
          data-slot="command-footer-content"
          className="cn-command-footer-content min-w-0 flex-1 flex-row items-center"
        >
          {renderTextChildren(children)}
        </View>
      </View>
    </TextStyle>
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
