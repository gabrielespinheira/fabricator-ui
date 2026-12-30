"use client"

// What a record view is made of, whatever it opens in: the root that holds the
// record, a bar that says where it lives and leaves it, a title edited where
// it is read, the content, and what shows while there is none.
import * as React from "react"
import { cn } from "cn"

import {
  type RecordViewController,
  RecordViewProvider,
  useOptionalRecordView,
  useRecordView,
  useRecordViewContext,
  type UseRecordViewOptions,
} from "@/registry/bases/__base__/hooks/use-record-view"
import { LocaleProvider, translate } from "@/registry/bases/__base__/lib/locale"
import { RECORD_VIEW_LABELS } from "@/registry/bases/__base__/lib/record-view-labels"
import {
  clampRecordViewWidth,
  getRecordViewWidthLimits,
  RECORD_VIEW_WIDTH,
  type RecordViewMode,
  type RecordViewProps as RecordViewBaseProps,
  stepRecordViewWidth,
} from "@/registry/bases/__base__/lib/record-view-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  RecordViewActions,
  RecordViewCommandButton,
  RecordViewHeader,
  RecordViewHeaderContext,
  type RecordViewHeaderProps,
  RecordViewModeIcon,
  RecordViewModeMenu,
} from "@/registry/bases/__base__/ui/record-view-header"
import {
  RecordViewTitle,
  type RecordViewTitleProps,
  useRecordViewLabels,
} from "@/registry/bases/__base__/ui/record-view-title"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"

// MARK: The root

/** What the view is given, beside what it shows. */
type RecordViewOptions = UseRecordViewOptions & {
  /** A BCP 47 tag for the dates and numbers inside, over the root's. */
  locale?: string
}

type RecordViewProps = RecordViewBaseProps & RecordViewOptions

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
  ...options
}: Extract<RecordViewRootProps, { view?: undefined }>) {
  const view = useRecordView(options)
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

// MARK: The layout

/** Fills the surface with a bar, what scrolls and a footer. */
function RecordViewLayout({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { mode } = useRecordViewContext()
  return (
    <div
      data-slot="record-view"
      data-mode={mode}
      className={cn(
        "cn-record-view-layout flex min-h-0 flex-1 flex-col",
        className
      )}
      {...props}
    />
  )
}

function RecordViewBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="record-view-body"
      className={cn(
        "cn-record-view-body @container/record-view min-h-0 flex-1 overflow-y-auto",
        className
      )}
      {...props}
    />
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
    return <Skeleton className="cn-record-view-cover shrink-0 rounded-none" />
  return status === "ready" ? children : null
}

/** The column that scrolls, at a measure that stays readable on a page. */
function RecordViewContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="record-view-content"
      className={cn("cn-record-view-content", className)}
      {...props}
    />
  )
}

/** The aside and the main content: two columns where there's room, else one. */
function RecordViewColumns({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="record-view-columns"
      className={cn("cn-record-view-columns", className)}
      {...props}
    />
  )
}

/** The record's properties. Nothing without any. */
function RecordViewAside({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  if (!children) return null
  return (
    <div
      data-slot="record-view-aside"
      className={cn("cn-record-view-aside", className)}
      {...props}
    >
      {children}
    </div>
  )
}

function RecordViewMain({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="record-view-main"
      className={cn("cn-record-view-main flex min-w-0 flex-col", className)}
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
}: Omit<React.ComponentProps<"div">, "children"> & {
  src: string
  alt?: string
  /** Controls that come forward with the pointer, such as "Change". */
  children?: React.ReactNode
}) {
  const [failed, setFailed] = React.useState<string | null>(null)
  if (failed === src) return null
  return (
    <div
      data-slot="record-view-cover"
      className={cn(
        "cn-record-view-cover group/record-view-cover relative shrink-0 overflow-hidden",
        className
      )}
      {...props}
    >
      <img
        src={src}
        alt={alt}
        decoding="async"
        className="size-full object-cover"
        onError={() => setFailed(src)}
      />
      {children && (
        <div className="cn-record-view-cover-actions absolute flex items-center">
          {children}
        </div>
      )}
    </div>
  )
}

function RecordViewSection({
  className,
  title,
  children,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="record-view-section"
      className={cn("cn-record-view-section flex flex-col", className)}
      {...props}
    >
      {title && <h3 className="cn-record-view-section-title">{title}</h3>}
      {children}
    </section>
  )
}

/** What stays under the scroll. Nothing without content. */
function RecordViewFooter({
  className,
  ...props
}: React.ComponentProps<"footer">) {
  if (!props.children) return null
  return (
    <footer
      data-slot="record-view-footer"
      className={cn(
        "cn-record-view-footer flex shrink-0 items-center",
        className
      )}
      {...props}
    />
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
}: Omit<React.ComponentProps<"div">, "title"> & {
  title: React.ReactNode
  /** Said at once, for something that went wrong. */
  isAlert?: boolean
}) {
  return (
    <div
      data-slot="record-view-message"
      className={cn(
        "cn-record-view-message flex flex-col items-center",
        className
      )}
      {...props}
    >
      <p
        role={isAlert ? "alert" : "status"}
        className="cn-record-view-message-title"
      >
        {title}
      </p>
      {children}
    </div>
  )
}

/** The rows of a record that hasn't arrived. */
function RecordViewLoading({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const labels = useRecordViewLabels()
  return (
    <div
      role="status"
      aria-label={labels.loading}
      data-slot="record-view-loading"
      className={cn("cn-record-view-state flex flex-col", className)}
      {...props}
    >
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="cn-record-view-skeleton flex items-center">
          <Skeleton className="cn-record-view-skeleton-label" />
          <Skeleton className="cn-record-view-skeleton-value" />
        </div>
      ))}
      <Skeleton className="cn-record-view-skeleton-block" />
    </div>
  )
}

function RecordViewMissing() {
  const labels = useRecordViewLabels()
  return (
    <RecordViewMessage data-slot="record-view-missing" title={labels.missing}>
      <p>{labels.missingHint}</p>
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
      <p>{labels.failedHint}</p>
      {retry && (
        <Button size="sm" variant="outline" onClick={() => retry()}>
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
  RecordViewProps,
  "state" | "onRetry" | "loading" | "missing" | "error" | "children"
>) {
  const view = useOptionalRecordView()
  const state = ownState ?? view?.status ?? "ready"
  if (state === "loading") return loading
  if (state === "missing") return missing
  if (state === "error") return error
  return children
}

// MARK: The side panel's edge

const DRAG_WIDTH = "--record-view-drag-width"

function getSurface(handle: HTMLElement) {
  const surface = handle.closest("[data-slot=record-view-surface]")
  return surface instanceof HTMLElement ? surface : null
}

/**
 * The side panel's inner edge, as a window splitter: it drags, the arrow keys,
 * Home and End move it, and a double-click goes back to the width it started
 * with. Only the surface's own width changes while it drags, so nothing inside
 * draws again until it's let go.
 */
function RecordViewResizeHandle({
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children" | "ref">) {
  const view = useRecordViewContext()
  const { mode, width, minWidth, maxWidth, isResizable, labels } = view
  const isOn = isResizable && mode === "side"
  const handle = React.useRef<HTMLDivElement>(null)
  const drag = React.useRef<{ x: number; from: number; to: number } | null>(
    null
  )
  const [isActive, setIsActive] = React.useState(false)
  // The width as laid out, inside the window: what ARIA reads.
  const [shown, setShown] = React.useState({
    width: RECORD_VIEW_WIDTH.default as number,
    windowWidth: 0,
  })
  React.useLayoutEffect(() => {
    const surface = handle.current && getSurface(handle.current)
    if (!isOn || !surface) return
    const measure = () =>
      setShown((last) => {
        const next = {
          width: surface.offsetWidth,
          windowWidth: window.innerWidth,
        }
        return last.width === next.width &&
          last.windowWidth === next.windowWidth
          ? last
          : next
      })
    const observer = new ResizeObserver(measure)
    observer.observe(surface)
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [isOn])
  if (!isOn) return null

  const getLimits = () =>
    getRecordViewWidthLimits(window.innerWidth, {
      min: minWidth,
      max: maxWidth,
    })
  const limits = getRecordViewWidthLimits(shown.windowWidth, {
    min: minWidth,
    max: maxWidth,
  })
  const isRtl = (element: HTMLElement) =>
    getComputedStyle(element).direction === "rtl"

  function endDrag(element: HTMLElement, isKept: boolean) {
    const moved = drag.current
    drag.current = null
    setIsActive(false)
    // In this order both land in one paint, and the panel never jumps.
    if (isKept && moved && moved.to !== moved.from) view.setWidth(moved.to)
    getSurface(element)?.style.removeProperty(DRAG_WIDTH)
  }

  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label={labels.panelWidth}
      aria-valuenow={shown.width}
      aria-valuemin={limits.min}
      aria-valuemax={limits.max}
      tabIndex={0}
      data-slot="record-view-resize"
      data-active={isActive || undefined}
      className={cn(
        "cn-record-view-resize absolute inset-y-0 start-0 z-10 hidden touch-none outline-none select-none sm:block",
        className
      )}
      {...props}
      onPointerDown={(event) => {
        props.onPointerDown?.(event)
        if (event.button !== 0 || event.defaultPrevented) return
        const surface = getSurface(event.currentTarget)
        if (!surface) return
        // Keeps the text under a fast drag from being selected.
        event.preventDefault()
        event.currentTarget.focus({ preventScroll: true })
        event.currentTarget.setPointerCapture(event.pointerId)
        const from = surface.offsetWidth
        drag.current = { x: event.clientX, from, to: from }
        setIsActive(true)
      }}
      onPointerMove={(event) => {
        props.onPointerMove?.(event)
        const start = drag.current
        const surface = getSurface(event.currentTarget)
        if (!start || !surface) return
        const delta = isRtl(surface)
          ? event.clientX - start.x
          : start.x - event.clientX
        start.to = clampRecordViewWidth(start.from + delta, getLimits())
        surface.style.setProperty(DRAG_WIDTH, `${start.to}px`)
      }}
      onPointerUp={(event) => {
        props.onPointerUp?.(event)
        endDrag(event.currentTarget, true)
      }}
      onPointerCancel={(event) => {
        props.onPointerCancel?.(event)
        endDrag(event.currentTarget, false)
      }}
      onDoubleClick={(event) => {
        props.onDoubleClick?.(event)
        view.resetWidth()
      }}
      onKeyDown={(event) => {
        props.onKeyDown?.(event)
        const surface = getSurface(event.currentTarget)
        if (event.defaultPrevented || !surface) return
        const next = stepRecordViewWidth(
          width ?? surface.offsetWidth,
          event.key,
          getLimits(),
          { isBig: event.shiftKey, isRtl: isRtl(surface) }
        )
        if (next === null) return
        event.preventDefault()
        view.setWidth(next)
      }}
    />
  )
}

// MARK: The whole of it

type RecordViewPiecesProps = Pick<
  RecordViewProps,
  | "context"
  | "description"
  | "actions"
  | "cover"
  | "aside"
  | "children"
  | "footer"
  | "loading"
  | "missing"
  | "error"
> & { modeMenu?: React.ReactNode }

/** Every piece in its place, the same in all three modes. */
function RecordViewPieces({
  cover,
  aside,
  children,
  footer,
  loading,
  missing,
  error,
  ...header
}: RecordViewPiecesProps) {
  return (
    <>
      <RecordViewHeader {...header} />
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
    </>
  )
}

/** A record in a surface of your own: all of it but the dialog. */
function RecordViewFrame({
  context,
  description,
  actions,
  modeMenu,
  cover,
  aside,
  children,
  footer,
  loading,
  missing,
  error,
  ...options
}: Omit<RecordViewProps, "open" | "className" | "onModeChange"> & {
  modeMenu?: React.ReactNode
}) {
  return (
    <RecordViewRoot open {...options}>
      <RecordViewLayout>
        <RecordViewPieces
          context={context}
          description={description}
          actions={actions}
          modeMenu={modeMenu}
          cover={cover}
          aside={aside}
          footer={footer}
          loading={loading}
          missing={missing}
          error={error}
        >
          {children}
        </RecordViewPieces>
      </RecordViewLayout>
    </RecordViewRoot>
  )
}

export {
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
  RecordViewFrame,
  RecordViewHeader,
  RecordViewHeaderContext,
  RecordViewLayout,
  RecordViewLoading,
  RecordViewMain,
  RecordViewMessage,
  RecordViewMissing,
  RecordViewModeIcon,
  RecordViewModeMenu,
  RecordViewPieces,
  RecordViewResizeHandle,
  RecordViewRoot,
  RecordViewSection,
  RecordViewState,
  RecordViewTitle,
  type RecordViewHeaderProps,
  type RecordViewMode,
  type RecordViewOptions,
  type RecordViewPiecesProps,
  type RecordViewProps,
  type RecordViewRootProps,
  type RecordViewTitleProps,
}
