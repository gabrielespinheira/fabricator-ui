// Record View: one record in a side panel, a centred sheet or the whole screen.
// On a phone every mode is a drawer, and Full page fills the screen. It reads
// the website's own controller, so its commands, title and words are the same.
import * as React from "react"
import {
  CheckIcon,
  LinkIcon,
  MaximizeIcon,
  PanelRightIcon,
  SquareIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import {
  AccessibilityInfo,
  Image,
  Keyboard,
  ScrollView,
  type StyleProp,
  TextInput,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native"
import { Gesture, GestureDetector } from "react-native-gesture-handler"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import {
  RECORD_VIEW_HEADER_SURFACE,
  type RecordViewCommandContext,
  type RecordViewCommands,
  type RecordViewController,
  RecordViewProvider,
  type RecordViewTitleField,
  useOptionalRecordView,
  useRecordView,
  useRecordViewContext,
  type UseRecordViewOptions,
  useRecordViewTitle,
} from "@/registry/fabricator/shared/hooks/use-record-view"
import {
  type CommandView,
  getCommandMenu,
} from "@/registry/fabricator/shared/lib/command-set"
import {
  LocaleProvider,
  translate,
  useLabels,
} from "@/registry/fabricator/shared/lib/locale"
import {
  RECORD_VIEW_LABELS,
  type RecordViewLabels,
} from "@/registry/fabricator/shared/lib/record-view-labels"
import {
  clampRecordViewWidth,
  getRecordViewWidthLimits,
  RECORD_VIEW_WIDTH,
  type RecordViewMode,
  type RecordViewProps as RecordViewBaseProps,
} from "@/registry/fabricator/shared/lib/record-view-model"
import { ControlSheet } from "@/registry/native/lib/control-sheet"
import { Button } from "@/registry/native/ui/button"
import { Drawer, DrawerContent, DrawerTitle } from "@/registry/native/ui/drawer"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

// MARK: Sizes

/** From this window up there is a panel beside and a sheet in the middle. */
const TABLET_WIDTH = 768
/** From this much room up the properties go beside the content. */
const COLUMNS_WIDTH = 896
/** The side panel's own width, a tablet's drawer. */
const PANEL_WIDTH = 384
const CENTER_WIDTH = { default: 640, wide: 1216 } as const
/** What's left of the window around the middle sheet. */
const CENTER_GAP = 64

/** What the view opens in here: a phone has one place for every mode but page. */
function usePlacement() {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const {
    mode,
    centerSize,
    width: own,
    minWidth,
    maxWidth,
  } = useRecordViewContext()
  const isTablet = width >= TABLET_WIDTH
  const limits = getRecordViewWidthLimits(width, {
    min: minWidth,
    max: maxWidth,
  })
  const panelWidth = clampRecordViewWidth(own ?? PANEL_WIDTH, limits)
  const centerWidth = Math.min(
    CENTER_WIDTH[centerSize],
    centerSize === "wide" ? width - CENTER_GAP : width * 0.84
  )
  const place = mode === "page" ? "page" : isTablet ? mode : "sheet"
  const room = {
    page: width - insets.left - insets.right,
    side: panelWidth,
    center: centerWidth,
    sheet: width,
  }[place]
  return {
    place,
    insets,
    limits,
    panelWidth,
    centerWidth,
    hasColumns: room >= COLUMNS_WIDTH,
  } as const
}

// MARK: The root

type RecordViewOptions = UseRecordViewOptions & {
  /** A BCP 47 tag for the dates and numbers inside, over the root's. */
  locale?: string
}

type RecordViewRootProps = { children?: React.ReactNode } & (
  | ({ view?: undefined } & RecordViewOptions)
  /** A view from `useRecordView`, for what's outside the root. */
  | ({ view: RecordViewController } & {
      [Key in keyof RecordViewOptions]?: undefined
    })
)

/** Holds a record and everything people can do to its view. Draws nothing. */
function RecordViewRoot(props: RecordViewRootProps) {
  return props.view ? (
    <RecordViewProvider view={props.view}>{props.children}</RecordViewProvider>
  ) : (
    <OwnRecordViewRoot {...props} />
  )
}

function OwnRecordViewRoot({
  locale,
  children,
  defaultWidth = PANEL_WIDTH,
  ...options
}: Extract<RecordViewRootProps, { view?: undefined }>) {
  const view = useRecordView({ ...options, defaultWidth })
  const content = (
    <RecordViewProvider view={view}>{children}</RecordViewProvider>
  )
  const { labels } = options
  return locale || labels ? (
    <LocaleProvider
      locale={locale}
      labels={labels && [translate(RECORD_VIEW_LABELS, labels)]}
    >
      {content}
    </LocaleProvider>
  ) : (
    content
  )
}

// MARK: The surface

/** The panel's width while it's dragged, and how a drag changes it. */
const PanelDragContext = React.createContext<{
  width: number
  setDragWidth: (width: number | null) => void
} | null>(null)

type RecordViewSurfaceProps = Omit<
  React.ComponentProps<typeof DrawerContent>,
  "style"
> & { style?: StyleProp<ViewStyle> }

/**
 * What the record opens in: a drawer on a phone; a panel, a sheet in the
 * middle or the whole screen on a tablet, by mode.
 */
function RecordViewSurface({
  className,
  style,
  children,
  ...props
}: RecordViewSurfaceProps) {
  const view = useRecordViewContext()
  const { isOpen, mode, title, titlePlaceholder, centerSize } = view
  const { place, insets, panelWidth, centerWidth } = usePlacement()
  // Only the surface draws again while its edge is dragged.
  const [dragWidth, setDragWidth] = React.useState<number | null>(null)
  const width = dragWidth ?? panelWidth
  const drag = React.useMemo(() => ({ width, setDragWidth }), [width])
  const isSide = place === "side"
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (open) view.setOpen(true)
        else view.runCommand("close", { source: "pointer" })
      }}
      modal={!isSide}
      swipeDirection={isSide ? "right" : "down"}
    >
      <DrawerContent
        data-slot="record-view-surface"
        className={cn("cn-record-view", className)}
        style={[
          place === "page" && {
            height: "100%",
            maxHeight: "100%",
            width: "100%",
            maxWidth: "100%",
            borderRadius: 0,
          },
          isSide && { height: "100%", width },
          place === "center" && {
            height: centerSize === "wide" ? "86%" : "72%",
            width: centerWidth,
            borderRadius: 20,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            overflow: "hidden",
          },
          style,
        ]}
        {...(place === "center"
          ? {
              viewportProps: {
                style: { justifyContent: "center", alignItems: "center" },
              },
            }
          : {})}
        {...props}
      >
        {/* The drawer's portal leaves the view behind. */}
        <RecordViewProvider view={view}>
          <PanelDragContext value={drag}>
            <DrawerTitle className="sr-only">
              {title || titlePlaceholder}
            </DrawerTitle>
            <View
              data-slot="record-view"
              data-mode={mode}
              className="cn-record-view-layout min-h-0 flex-1"
              style={
                place === "page"
                  ? {
                      paddingTop: insets.top,
                      paddingBottom: insets.bottom,
                      paddingLeft: insets.left,
                      paddingRight: insets.right,
                    }
                  : undefined
              }
            >
              {children}
            </View>
          </PanelDragContext>
        </RecordViewProvider>
      </DrawerContent>
    </Drawer>
  )
}

/**
 * A tablet's side panel resizes by its inner edge: drag it, or tap it twice
 * for the width it started with. VoiceOver and TalkBack swipe up and down on it.
 */
function RecordViewResizeHandle({
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children">) {
  const view = useRecordViewContext()
  const drag = React.use(PanelDragContext)
  const { place, limits, panelWidth } = usePlacement()
  if (!view.isResizable || place !== "side" || !drag) return null

  const reach = (translation: number) =>
    clampRecordViewWidth(panelWidth - translation, limits)
  // The sheet's own swipe starts later, so along the edge this one wins.
  const pan = Gesture.Pan()
    .activeOffsetX([-2, 2])
    .runOnJS(true)
    .onUpdate(({ translationX }) => drag.setDragWidth(reach(translationX)))
    .onEnd(({ translationX }, isDone) => {
      const width = reach(translationX)
      if (isDone && width !== panelWidth) view.setWidth(width)
    })
    .onFinalize(() => drag.setDragWidth(null))
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .runOnJS(true)
    .onEnd((_, isDone) => {
      if (isDone) view.resetWidth()
    })
  const step = (by: number) =>
    view.setWidth(clampRecordViewWidth(panelWidth + by, limits))

  return (
    <GestureDetector gesture={Gesture.Race(pan, doubleTap)}>
      <View
        data-slot="record-view-resize"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={view.labels.panelWidth}
        accessibilityValue={{
          min: limits.min,
          max: limits.max,
          now: drag.width,
        }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) =>
          step(
            nativeEvent.actionName === "increment"
              ? RECORD_VIEW_WIDTH.bigStep
              : -RECORD_VIEW_WIDTH.bigStep
          )
        }
        className={cn(
          "cn-record-view-resize absolute inset-y-0 left-0 z-10 items-center justify-center",
          className
        )}
        {...props}
      >
        <View className="cn-record-view-resize-bar" />
      </View>
    </GestureDetector>
  )
}

// MARK: The whole view

type RecordViewProps = RecordViewBaseProps &
  RecordViewOptions &
  Omit<RecordViewSurfaceProps, "children" | keyof RecordViewBaseProps>

/** The whole view. The parts under it are what it's made of. */
function RecordView({
  open,
  onOpenChange,
  mode,
  onModeChange,
  recordId,
  title,
  onTitleChange,
  titlePlaceholder,
  titleMaxLength,
  state,
  isReadOnly,
  onRetry,
  onCopyLink,
  centerSize,
  width,
  defaultWidth,
  onWidthChange,
  minWidth,
  maxWidth,
  isResizable,
  commands,
  labels,
  locale,
  context,
  description,
  actions,
  cover,
  aside,
  children,
  footer,
  loading,
  missing,
  error,
  ...surface
}: RecordViewProps) {
  return (
    <RecordViewRoot
      open={open}
      onOpenChange={onOpenChange}
      mode={mode}
      onModeChange={onModeChange}
      recordId={recordId}
      title={title}
      onTitleChange={onTitleChange}
      titlePlaceholder={titlePlaceholder}
      titleMaxLength={titleMaxLength}
      state={state}
      isReadOnly={isReadOnly}
      onRetry={onRetry}
      onCopyLink={onCopyLink}
      centerSize={centerSize}
      width={width}
      defaultWidth={defaultWidth}
      onWidthChange={onWidthChange}
      minWidth={minWidth}
      maxWidth={maxWidth}
      isResizable={isResizable}
      commands={commands}
      labels={labels}
      locale={locale}
    >
      <RecordViewSurface {...surface}>
        <RecordViewHeader
          context={context}
          description={description}
          actions={actions}
        />
        <RecordViewBody>
          <RecordViewCoverArea>{cover}</RecordViewCoverArea>
          <RecordViewContent>
            <RecordViewTitle />
            <RecordViewState loading={loading} missing={missing} error={error}>
              <RecordViewColumns>
                <RecordViewAside>{aside}</RecordViewAside>
                <RecordViewMain>{children}</RecordViewMain>
              </RecordViewColumns>
            </RecordViewState>
          </RecordViewContent>
        </RecordViewBody>
        <RecordViewFooter>{footer}</RecordViewFooter>
        <RecordViewResizeHandle />
      </RecordViewSurface>
    </RecordViewRoot>
  )
}

// MARK: The header

const modeIcons: Record<RecordViewMode, typeof XIcon> = {
  side: PanelRightIcon,
  center: SquareIcon,
  page: MaximizeIcon,
}

/** The icon of a command of ours; an app's brings its own. */
function getCommandIcon(id: string, mode: RecordViewMode): React.ReactNode {
  const Icon =
    id === "copy-link"
      ? LinkIcon
      : id === "close"
        ? XIcon
        : id === "change-mode"
          ? modeIcons[mode]
          : id === "mode-side"
            ? PanelRightIcon
            : id === "mode-center"
              ? SquareIcon
              : id === "mode-page"
                ? MaximizeIcon
                : undefined
  return Icon ? <Icon /> : undefined
}

// A phone's header buttons take the full touch size, as a sheet's do; a
// tablet's panel keeps the website's small ones.
function useHeaderIconSize() {
  const { width } = useWindowDimensions()
  return width >= TABLET_WIDTH ? "icon-sm" : "icon"
}

type RecordViewHeaderProps = React.ComponentProps<typeof View> &
  Pick<RecordViewBaseProps, "context" | "description" | "actions"> & {
    /** Outside a `RecordViewRoot`, closes the record. */
    onOpenChange?: RecordViewBaseProps["onOpenChange"]
    mode?: RecordViewMode
    onModeChange?: RecordViewBaseProps["onModeChange"]
    isReadOnly?: boolean
    onCopyLink?: RecordViewBaseProps["onCopyLink"]
    /** A menu of modes of your own, before `actions`. */
    modeMenu?: React.ReactNode
  }

/**
 * The bar itself. What's inside replaces what it draws: `context`, or else the
 * `description`, and the header's commands.
 */
function RecordViewHeader({
  onOpenChange,
  mode,
  onModeChange,
  isReadOnly,
  onCopyLink,
  ...props
}: RecordViewHeaderProps) {
  const bar = <RecordViewHeaderBar {...props} />
  return onOpenChange ? (
    <RecordViewRoot
      open
      title=""
      onOpenChange={onOpenChange}
      mode={mode}
      onModeChange={onModeChange}
      isReadOnly={isReadOnly}
      onCopyLink={onCopyLink}
    >
      {bar}
    </RecordViewRoot>
  ) : (
    bar
  )
}

function RecordViewHeaderBar({
  context,
  description,
  actions,
  modeMenu,
  className,
  children,
  ...props
}: Omit<
  RecordViewHeaderProps,
  "onOpenChange" | "mode" | "onModeChange" | "isReadOnly" | "onCopyLink"
>) {
  return (
    <View
      data-slot="record-view-header"
      className={cn("cn-record-view-header flex-row items-center", className)}
      {...props}
    >
      {children ?? (
        <>
          <RecordViewHeaderContext>
            {context ?? description}
          </RecordViewHeaderContext>
          <RecordViewActions>
            {modeMenu}
            {actions}
          </RecordViewActions>
        </>
      )}
    </View>
  )
}

/** Where the record lives, and that it's read only when it is. */
function RecordViewHeaderContext({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { isReadOnly, labels } = useRecordViewContext()
  return (
    <View
      data-slot="record-view-context"
      className={cn(
        "cn-record-view-context min-w-0 flex-1 flex-row items-center",
        className
      )}
      {...props}
    >
      {typeof children === "string" ? (
        <Text numberOfLines={1} className="cn-record-view-context-text shrink">
          {children}
        </Text>
      ) : (
        children
      )}
      {isReadOnly && (
        <Text className="cn-record-view-badge">{labels.readOnly}</Text>
      )}
    </View>
  )
}

/**
 * The commands of the header as buttons, in their order. What's inside goes
 * before Close.
 */
function RecordViewActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const view = useRecordViewContext()
  const commands = view.getCommands(RECORD_VIEW_HEADER_SURFACE, {
    surface: RECORD_VIEW_HEADER_SURFACE,
  })
  const isBeforeClose = commands.at(-1)?.id === "close"
  return (
    <View
      data-slot="record-view-actions"
      className={cn("cn-record-view-actions flex-row items-center", className)}
      {...props}
    >
      {commands.map((command) => (
        <React.Fragment key={command.id}>
          {isBeforeClose && command.id === "close" && children}
          <RecordViewCommandButton command={command} />
        </React.Fragment>
      ))}
      {!isBeforeClose && children}
    </View>
  )
}

const FROM_BUTTON = {
  source: "button",
  surface: RECORD_VIEW_HEADER_SURFACE,
} as const
const FROM_MENU = {
  source: "menu",
  surface: RECORD_VIEW_HEADER_SURFACE,
} as const

/** One command of the header: a button, or a sheet of the ones inside it. */
function RecordViewCommandButton({ command }: { command: CommandView }) {
  const view = useRecordViewContext()
  const iconSize = useHeaderIconSize()
  const { id, label, isToggle, isActive, canRun, items } = command
  if (items) return <RecordViewCommandMenu command={command} />
  if (id === "copy-link") return <RecordViewCopyLink command={command} />
  const icon = command.icon ?? getCommandIcon(id, view.mode)
  return (
    <Button
      variant="ghost"
      size={icon ? iconSize : "sm"}
      accessibilityLabel={label}
      accessibilityState={isToggle ? { selected: isActive } : undefined}
      disabled={!canRun}
      onPress={() => view.runCommand(id, FROM_BUTTON)}
    >
      {icon ?? label}
    </Button>
  )
}

/** The menu that opens the record in another mode. */
function RecordViewModeMenu() {
  const command = useRecordViewContext().getCommand("change-mode", FROM_MENU)
  return command?.items ? <RecordViewCommandMenu command={command} /> : null
}

function RecordViewCommandMenu({ command }: { command: CommandView }) {
  const view = useRecordViewContext()
  const iconSize = useHeaderIconSize()
  const [isOpen, setIsOpen] = React.useState(false)
  const icon = command.icon ?? getCommandIcon(command.id, view.mode)
  const items = (command.items ?? []).map((item) => ({
    ...item,
    icon: item.icon ?? getCommandIcon(item.id, view.mode),
  }))
  return (
    <>
      <Button
        variant="ghost"
        size={icon ? iconSize : "sm"}
        accessibilityLabel={command.label}
        disabled={!command.canRun}
        onPress={() => setIsOpen(true)}
      >
        {icon ?? command.label}
      </Button>
      <ControlSheet
        open={isOpen}
        onOpenChange={setIsOpen}
        label={command.label}
        groups={getCommandMenu(items, (id) => view.runCommand(id, FROM_MENU))}
      />
    </>
  )
}

/** Says for a moment that the link was copied, once it was. */
function RecordViewCopyLink({ command }: { command: CommandView }) {
  const view = useRecordViewContext()
  const iconSize = useHeaderIconSize()
  const [isCopied, setIsCopied] = React.useState(false)
  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setIsCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [isCopied])
  async function copy() {
    await view.startCommand(command.id, FROM_BUTTON)
    setIsCopied(true)
  }
  return (
    <Button
      variant="ghost"
      size={iconSize}
      accessibilityLabel={isCopied ? view.labels.linkCopied : command.label}
      disabled={!command.canRun}
      onPress={() => void copy()}
    >
      {isCopied ? (
        <CheckIcon />
      ) : (
        (command.icon ?? getCommandIcon(command.id, view.mode))
      )}
    </Button>
  )
}

// MARK: The title

/** The words of the view around a part, or the root's outside of one. */
function useRecordViewLabels() {
  const provided = useLabels(RECORD_VIEW_LABELS)
  return useOptionalRecordView()?.labels ?? provided
}

type RecordViewTitleProps = Omit<
  React.ComponentProps<typeof TextInput>,
  "value" | "defaultValue" | "children"
> & {
  /** Its own title, for one outside a `RecordViewRoot`. */
  title?: string
  onTitleChange?: RecordViewBaseProps["onTitleChange"]
}

/** The record's name. Editable, it saves on leaving the field. */
function RecordViewTitle({
  title,
  onTitleChange,
  ...props
}: RecordViewTitleProps) {
  const view = useOptionalRecordView()
  if (title !== undefined || !view)
    return (
      <OwnRecordViewTitle
        {...props}
        title={title ?? ""}
        onTitleChange={onTitleChange}
      />
    )
  // A record that isn't there has no title to show.
  if (view.status === "missing" || view.status === "error") return null
  return (
    <RecordViewTitleText
      placeholder={view.titlePlaceholder}
      maxLength={view.titleMaxLength}
      {...props}
      field={view.titleField}
    />
  )
}

function OwnRecordViewTitle({
  title,
  onTitleChange,
  ...props
}: RecordViewTitleProps & { title: string }) {
  const field = useRecordViewTitle({ title, onTitleChange })
  return <RecordViewTitleText {...props} field={field} />
}

function RecordViewTitleText({
  field,
  className,
  onChangeText,
  onEndEditing,
  ...props
}: Omit<RecordViewTitleProps, "title" | "onTitleChange"> & {
  field: RecordViewTitleField
}) {
  const labels = useRecordViewLabels()
  const { text, status } = field
  const message =
    status === "saving"
      ? labels.savingTitle
      : status === "failed"
        ? labels.titleFailed
        : undefined
  React.useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message)
  }, [message])
  // Closing the record takes the field away before it reports the end of
  // editing, so what was typed is saved here.
  const save = React.useEffectEvent(() => field.save())
  React.useEffect(() => () => save(), [])
  if (!field.isEditable)
    return (
      <Text
        data-slot="record-view-title"
        accessibilityRole="header"
        className={cn("cn-record-view-title", className)}
      >
        {text}
      </Text>
    )
  return (
    <View
      data-slot="record-view-title-field"
      data-status={status}
      className="relative"
    >
      <TextInput
        accessibilityLabel={labels.title}
        accessibilityHint={status === "failed" ? labels.titleFailed : undefined}
        multiline
        scrollEnabled={false}
        submitBehavior="blurAndSubmit"
        placeholderTextColorClassName="accent-muted-foreground"
        selectionColorClassName="accent-primary"
        {...props}
        data-slot="record-view-title"
        value={text}
        className={cn("cn-record-view-title p-0", className)}
        onChangeText={(next) => {
          onChangeText?.(next)
          field.setText(next)
        }}
        onEndEditing={(event) => {
          onEndEditing?.(event)
          // The keyboard can correct the last word as it leaves.
          field.save(event.nativeEvent.text)
        }}
      />
      {status === "saving" && (
        <View
          aria-hidden
          pointerEvents="none"
          className="cn-record-view-title-saving absolute"
        >
          <Spinner className="text-muted-foreground" />
        </View>
      )}
      {status === "failed" && (
        <View
          data-slot="record-view-title-error"
          className="cn-record-view-title-error flex-row flex-wrap items-center"
        >
          <Text className="cn-record-view-title-error-text">
            {labels.titleFailed}
          </Text>
          <Button size="sm" variant="outline" onPress={field.retry}>
            {labels.retry}
          </Button>
          <Button size="sm" variant="ghost" onPress={field.discard}>
            {labels.discard}
          </Button>
        </View>
      )}
    </View>
  )
}

// MARK: The body

// What stays between a field you type in and the edge of the body.
const FIELD_GAP = 16

type Measurable = Pick<React.ComponentRef<typeof View>, "measureLayout">

const RecordViewRevealContext = React.createContext<(part: Measurable) => void>(
  () => {}
)

/**
 * Scrolls a part of the open record into view, such as a comment just sent:
 * what `scrollIntoView` does on the web.
 */
function useRecordViewReveal() {
  return React.use(RecordViewRevealContext)
}

// MARK: The layout

function RecordViewBody({
  className,
  onLayout,
  onScroll,
  onContentSizeChange,
  ...props
}: React.ComponentProps<typeof ScrollView>) {
  const bodyRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const contentRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const heightRef = React.useRef(0)
  const offsetRef = React.useRef(0)
  const reveal = React.useCallback((part: Measurable) => {
    if (!contentRef.current) return
    part.measureLayout(
      contentRef.current,
      (_x, top, _width, height) => {
        const end = top + height + FIELD_GAP - heightRef.current
        if (end <= offsetRef.current) return
        // One taller than the body shows its start.
        bodyRef.current?.scrollTo({ y: Math.min(end, top) })
      },
      // One in the footer is always in view.
      () => {}
    )
  }, [])
  const revealField = React.useCallback(() => {
    const field = TextInput.State.currentlyFocusedInput()
    if (field) reveal(field)
  }, [reveal])
  // The keyboard makes the drawer shorter, which can leave the field you
  // tapped below the body's edge. iOS drops a scroll that starts before the
  // keyboard is up.
  React.useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", revealField)
    return () => subscription.remove()
  }, [revealField])
  return (
    <RecordViewRevealContext value={reveal}>
      <ScrollView
        ref={bodyRef}
        innerViewRef={contentRef}
        data-slot="record-view-body"
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        className={cn("cn-record-view-body min-h-0", className)}
        onLayout={(event) => {
          heightRef.current = event.nativeEvent.layout.height
          onLayout?.(event)
        }}
        onScroll={(event) => {
          offsetRef.current = event.nativeEvent.contentOffset.y
          onScroll?.(event)
        }}
        // What you add over the field you type in pushes it down.
        onContentSizeChange={(width, height) => {
          if (Keyboard.isVisible()) revealField()
          onContentSizeChange?.(width, height)
        }}
        {...props}
      />
    </RecordViewRevealContext>
  )
}

/**
 * The picture's place across the top. It holds it while the record loads, and
 * leaves nothing behind when there's no record.
 */
function RecordViewCoverArea({ children }: { children?: React.ReactNode }) {
  const { status } = useRecordViewContext()
  if (!children) return null
  if (status === "loading")
    return <Skeleton className="cn-record-view-cover rounded-none" />
  return status === "ready" ? children : null
}

/** The column that scrolls, at a measure that stays readable on a page. */
function RecordViewContent({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="record-view-content"
      className={cn("cn-record-view-content", className)}
      {...props}
    />
  )
}

/** The aside and the main content: two columns where there's room, else one. */
function RecordViewColumns({
  className,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { hasColumns } = usePlacement()
  return (
    <View
      data-slot="record-view-columns"
      data-columns={hasColumns}
      className={cn("cn-record-view-columns", className)}
      style={[hasColumns && { flexDirection: "row-reverse" }, style]}
      {...props}
    />
  )
}

/** The record's properties. Nothing without any. */
function RecordViewAside({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { hasColumns } = usePlacement()
  if (!children) return null
  return (
    <View
      data-slot="record-view-aside"
      data-columns={hasColumns}
      className={cn("cn-record-view-aside", className)}
      {...props}
    >
      {children}
    </View>
  )
}

function RecordViewMain({
  className,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { hasColumns } = usePlacement()
  return (
    <View
      data-slot="record-view-main"
      className={cn("cn-record-view-main min-w-0", className)}
      style={[hasColumns && { flex: 1 }, style]}
      {...props}
    />
  )
}

/** The record's picture. One that doesn't load leaves no gap behind. */
function RecordViewCover({
  src,
  alt = "",
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  src: string
  alt?: string
  /** Controls over the picture, such as "Change". */
  children?: React.ReactNode
}) {
  const [failed, setFailed] = React.useState<string | null>(null)
  if (failed === src) return null
  return (
    <View
      data-slot="record-view-cover"
      className={cn("cn-record-view-cover overflow-hidden", className)}
      {...props}
    >
      <Image
        accessible={alt !== ""}
        accessibilityLabel={alt || undefined}
        source={{ uri: src }}
        resizeMode="cover"
        className="size-full"
        onError={() => setFailed(src)}
      />
      {children && (
        <View className="cn-record-view-cover-actions absolute flex-row items-center">
          {children}
        </View>
      )}
    </View>
  )
}

function RecordViewSection({
  className,
  title,
  children,
  ...props
}: React.ComponentProps<typeof View> & { title?: string }) {
  return (
    <View
      data-slot="record-view-section"
      className={cn("cn-record-view-section flex-col", className)}
      {...props}
    >
      {title && (
        <Text
          accessibilityRole="header"
          className="cn-record-view-section-title"
        >
          {title}
        </Text>
      )}
      {children}
    </View>
  )
}

/** What stays under the scroll. Nothing without content. */
function RecordViewFooter({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  if (!children) return null
  return (
    <View
      data-slot="record-view-footer"
      className={cn("cn-record-view-footer flex-row items-center", className)}
      {...props}
    >
      {typeof children === "string" ? <Text>{children}</Text> : children}
    </View>
  )
}

// MARK: Without a record

/** What to say in place of the record, in the middle of the view. */
function RecordViewMessage({
  title,
  isAlert,
  className,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  title: React.ReactNode
  /** Said at once, for something that went wrong. */
  isAlert?: boolean
}) {
  return (
    <View
      data-slot="record-view-message"
      className={cn("cn-record-view-message items-center", className)}
      {...props}
    >
      <Text
        accessibilityRole={isAlert ? "alert" : undefined}
        accessibilityLiveRegion={isAlert ? "assertive" : "polite"}
        className="cn-record-view-message-title"
      >
        {title}
      </Text>
      {typeof children === "string" ? (
        <Text className="cn-record-view-message-text">{children}</Text>
      ) : (
        children
      )}
    </View>
  )
}

/** The rows of a record that hasn't arrived. */
function RecordViewLoading({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const labels = useRecordViewLabels()
  return (
    <View
      data-slot="record-view-loading"
      accessibilityLabel={labels.loading}
      accessibilityState={{ busy: true }}
      className={cn("cn-record-view-state", className)}
      {...props}
    >
      {[0, 1, 2, 3, 4].map((row) => (
        <View
          key={row}
          className="cn-record-view-skeleton flex-row items-center"
        >
          <Skeleton className="cn-record-view-skeleton-label" />
          <Skeleton className="cn-record-view-skeleton-value" />
        </View>
      ))}
      <Skeleton className="cn-record-view-skeleton-block" />
    </View>
  )
}

function RecordViewMissing() {
  const labels = useRecordViewLabels()
  return (
    <RecordViewMessage data-slot="record-view-missing" title={labels.missing}>
      {labels.missingHint}
    </RecordViewMessage>
  )
}

/** Tries again with `onRetry`: its own, or the view's. */
function RecordViewError({ onRetry }: { onRetry?: () => void }) {
  const labels = useRecordViewLabels()
  const view = useOptionalRecordView()
  const retry = onRetry ?? view?.retry
  return (
    <RecordViewMessage
      data-slot="record-view-error"
      title={labels.failed}
      isAlert
    >
      <Text className="cn-record-view-message-text">{labels.failedHint}</Text>
      {retry && (
        <Button size="sm" variant="outline" onPress={() => retry()}>
          {labels.retry}
        </Button>
      )}
    </RecordViewMessage>
  )
}

/** The content, or what stands in for it in the record's state. */
function RecordViewState({
  state: ownState,
  onRetry,
  loading = <RecordViewLoading />,
  missing = <RecordViewMissing />,
  error = <RecordViewError onRetry={onRetry} />,
  children,
}: Pick<
  RecordViewBaseProps,
  "state" | "onRetry" | "loading" | "missing" | "error" | "children"
>) {
  const view = useOptionalRecordView()
  const state = ownState ?? view?.status ?? "ready"
  if (state === "loading") return loading
  if (state === "missing") return missing
  if (state === "error") return error
  return children
}

export {
  RECORD_VIEW_LABELS,
  RecordView,
  RecordViewActions,
  RecordViewAside,
  RecordViewBody,
  RecordViewColumns,
  RecordViewCommandButton,
  RecordViewContent,
  RecordViewCover,
  RecordViewCoverArea,
  RecordViewError,
  RecordViewFooter,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewLoading,
  RecordViewMain,
  RecordViewMessage,
  RecordViewMissing,
  RecordViewModeMenu,
  RecordViewResizeHandle,
  RecordViewRoot,
  RecordViewSection,
  RecordViewState,
  RecordViewSurface,
  RecordViewTitle,
  useRecordViewReveal,
  useRecordView,
  useRecordViewContext,
  type RecordViewCommandContext,
  type RecordViewCommands,
  type RecordViewController,
  type RecordViewLabels,
  type RecordViewMode,
  type RecordViewProps,
  type RecordViewRootProps,
  type RecordViewSurfaceProps,
  type UseRecordViewOptions,
}
