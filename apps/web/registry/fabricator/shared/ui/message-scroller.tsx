"use client"

import * as React from "react"
import {
  MessageScroller as MessageScrollerPrimitive,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
} from "@shadcn/react/message-scroller"
import { cn } from "cn"

import {
  countUnreadMessages,
  formatUnreadCount,
  getSeenMessageId,
  getUnreadLabel,
  shouldLoadEarlier,
  shouldReleaseReplySpace,
} from "@/registry/bases/__base__/lib/message-scroller-controls-model"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Button } from "@/registry/bases/__base__/ui/button"
import { Spinner } from "@/registry/bases/__base__/ui/spinner"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"
// How close to the end counts as at the end, as the primitive measures it.
const RELEASE_THRESHOLD = 8

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false
  )
}

function MessageScrollerProvider(
  props: React.ComponentProps<typeof MessageScrollerPrimitive.Provider>
) {
  return <MessageScrollerPrimitive.Provider {...props} />
}

function MessageScroller({
  className,
  children,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Root>) {
  return (
    <MessageScrollerPrimitive.Root
      data-slot="message-scroller"
      className={cn(
        "cn-message-scroller group/message-scroller relative flex size-full min-h-0 flex-col overflow-hidden",
        className
      )}
      {...props}
    >
      {children}
      {/* The viewport's fade mask would clip its own focus ring, so the
          ring is drawn over it by a later sibling. */}
      <span
        aria-hidden="true"
        data-slot="message-scroller-focus-ring"
        className="cn-message-scroller-focus-ring pointer-events-none absolute inset-0 opacity-0 peer-focus-visible/message-scroller-viewport:opacity-100"
      />
    </MessageScrollerPrimitive.Root>
  )
}

function MessageScrollerViewport({
  className,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Viewport>) {
  return (
    <MessageScrollerPrimitive.Viewport
      data-slot="message-scroller-viewport"
      className={cn(
        "cn-message-scroller-viewport peer/message-scroller-viewport size-full min-h-0 min-w-0 scroll-fade scrollbar-thin scrollbar-gutter-stable overflow-y-auto overscroll-contain contain-content outline-none data-autoscrolling:scrollbar-thumb-transparent data-autoscrolling:scrollbar-track-transparent data-pending-scroll:invisible",
        className
      )}
      {...props}
    />
  )
}

function readMoveMotion(element: Element) {
  const style = getComputedStyle(element)
  const duration = style.getPropertyValue("--motion-move").trim()
  const amount = Number.parseFloat(duration) || 0
  const scale = Number.parseFloat(style.getPropertyValue("--motion-scale"))
  return {
    duration:
      amount *
      (duration.endsWith("ms") ? 1 : 1000) *
      (Number.isFinite(scale) ? scale : 1),
    easing: style.getPropertyValue("--motion-ease-move").trim() || "ease-out",
  }
}

function MessageScrollerContent({
  className,
  ref,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Content>) {
  const { scrollToEnd } = useMessageScroller()
  const isReducedMotion = usePrefersReducedMotion()
  const contentRef = React.useRef<HTMLDivElement>(null)
  const isBusy = props["aria-busy"] === true || props["aria-busy"] === "true"
  const wasBusyRef = React.useRef(isBusy)
  // Stable, so the primitive doesn't detach and reattach its content each render.
  const setContentRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node
      if (typeof ref === "function") ref(node)
      else if (ref) ref.current = node
    },
    [ref]
  )

  // A new turn scrolls to the top with space held below for its reply. Once
  // `aria-busy` clears, the space goes and the turn glides down onto the
  // composer, so a short reply doesn't leave an empty band under it.
  React.useEffect(() => {
    const wasBusy = wasBusyRef.current
    wasBusyRef.current = isBusy
    if (!wasBusy || isBusy) return
    // Two frames on, so the primitive has resized the space to whatever the
    // finished reply added (a row of actions, say).
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(releaseReplySpace)
    })
    function releaseReplySpace() {
      const content = contentRef.current
      const viewport = content?.closest<HTMLElement>(
        "[data-slot=message-scroller-viewport]"
      )
      const spacer = content?.querySelector<HTMLElement>(
        ":scope > [data-message-scroller-spacer]"
      )
      if (!content || !viewport || !spacer) return
      const isReady = shouldReleaseReplySpace({
        wasBusy,
        isBusy,
        spaceHeight: spacer.hidden ? 0 : spacer.offsetHeight,
        distanceFromEnd:
          viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop,
        threshold: RELEASE_THRESHOLD,
      })
      if (!isReady) return
      const before = viewport.scrollTop
      scrollToEnd({ behavior: "auto" })
      const shift = before - viewport.scrollTop
      if (shift <= 0 || isReducedMotion) return
      const { duration, easing } = readMoveMotion(content)
      content.animate(
        [{ transform: `translateY(${-shift}px)` }, { transform: "none" }],
        { duration, easing }
      )
    }
    return () => cancelAnimationFrame(frame)
  }, [isBusy, isReducedMotion, scrollToEnd])

  return (
    <MessageScrollerPrimitive.Content
      ref={setContentRef}
      data-slot="message-scroller-content"
      className={cn(
        "cn-message-scroller-content flex h-max min-h-full flex-col",
        className
      )}
      {...props}
    />
  )
}

function MessageScrollerItem({
  className,
  scrollAnchor = false,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Item>) {
  return (
    <MessageScrollerPrimitive.Item
      data-slot="message-scroller-item"
      scrollAnchor={scrollAnchor}
      className={cn(
        "cn-message-scroller-item min-w-0 shrink-0 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]",
        className
      )}
      {...props}
    />
  )
}

/**
 * Loads older messages: a button, and on its own once the reader scrolls
 * near the start. Goes inside `MessageScrollerViewport`, before
 * `MessageScrollerContent`, so prepended rows keep the reader's place.
 */
function MessageScrollerHistory({
  hasMore = true,
  loading = false,
  autoLoad = true,
  onLoad,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** More messages exist before the first one shown. */
  hasMore?: boolean
  /** A load is running: the button waits and a status is announced. */
  loading?: boolean
  /** Loads as the start comes within a screen of the view. */
  autoLoad?: boolean
  onLoad?: () => void
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const onLoadRef = React.useRef(onLoad)
  React.useEffect(() => {
    onLoadRef.current = onLoad
  })

  // Rerun as each load settles: observing again reports whether the start
  // is still near, so a short batch loads the next one.
  React.useEffect(() => {
    const element = ref.current
    if (!autoLoad || !element || typeof IntersectionObserver === "undefined") {
      return
    }
    const viewport = element.closest<HTMLElement>(
      "[data-slot=message-scroller-viewport]"
    )
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1)
        const isReady = shouldLoadEarlier({
          isNear: Boolean(entry?.isIntersecting),
          hasMore,
          loading,
          isPositioning: viewport?.hasAttribute("data-pending-scroll") ?? false,
        })
        if (!isReady) return
        observer.disconnect()
        onLoadRef.current?.()
      },
      { root: viewport, rootMargin: "100% 0px 0px 0px" }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [autoLoad, hasMore, loading])

  const state = loading ? "loading" : hasMore ? "idle" : "end"
  if (state === "end" && children === undefined) return null

  return (
    <div
      ref={ref}
      data-slot="message-scroller-history"
      data-state={state}
      className={cn(
        "cn-message-scroller-history flex shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      {state === "end" ? (
        children
      ) : (
        <>
          <Button
            variant="ghost"
            size="sm"
            aria-disabled={loading || undefined}
            onClick={() => {
              if (!loading) onLoad?.()
            }}
            className="cn-message-scroller-history-button"
          >
            {loading ? (
              <Spinner aria-hidden data-icon="inline-start" />
            ) : (
              <IconPlaceholder
                lucide="ArrowUpIcon"
                tabler="IconArrowUp"
                hugeicons="ArrowUp02Icon"
                phosphor="ArrowUpIcon"
                remixicon="RiArrowUpLine"
                data-icon="inline-start"
              />
            )}
            {loading ? "Loading earlier messages" : "Load earlier messages"}
          </Button>
          <span role="status" className="sr-only">
            {loading ? "Loading earlier messages" : ""}
          </span>
        </>
      )}
    </div>
  )
}

/**
 * How many of `messageIds` arrived after the reader left the end. Pass the
 * ids that should count, such as replies and not the reader's own messages;
 * older messages loaded above never count.
 */
function useMessageScrollerUnread(messageIds: readonly string[]) {
  const { end } = useMessageScrollerScrollable()
  const [seenId, setSeenId] = React.useState(() => messageIds.at(-1))
  const nextSeenId = getSeenMessageId({ messageIds, seenId, atEnd: !end })
  if (nextSeenId !== seenId) setSeenId(nextSeenId)
  return countUnreadMessages(messageIds, nextSeenId)
}

function MessageScrollerButton({
  direction = "end",
  behavior,
  unreadCount = 0,
  className,
  children,
  render,
  variant = "secondary",
  size = "icon",
  onClick,
  ...props
}: React.ComponentProps<typeof MessageScrollerPrimitive.Button> &
  Pick<React.ComponentProps<typeof Button>, "variant" | "size"> & {
    /** New messages below the view, shown on the end button as a count. */
    unreadCount?: number
  }) {
  const isReducedMotion = usePrefersReducedMotion()
  const count = direction === "end" ? Math.max(0, Math.floor(unreadCount)) : 0
  return (
    <MessageScrollerPrimitive.Button
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        // The button turns inert once the jump lands, which would drop focus
        // to the page: hand it to the transcript the reader jumped through.
        if (document.activeElement !== event.currentTarget) return
        const viewport = event.currentTarget
          .closest("[data-slot=message-scroller]")
          ?.querySelector<HTMLElement>("[data-slot=message-scroller-viewport]")
        queueMicrotask(() => viewport?.focus({ preventScroll: true }))
      }}
      data-slot="message-scroller-button"
      data-unread={count > 0 ? "" : undefined}
      data-direction={direction}
      data-variant={variant}
      data-size={size}
      direction={direction}
      behavior={behavior ?? (isReducedMotion ? "auto" : "smooth")}
      className={cn(
        "cn-message-scroller-button absolute inset-s-1/2 -translate-x-1/2 overflow-visible border-border bg-background text-foreground transition-[translate,scale,opacity] duration-200 hover:bg-muted hover:text-foreground data-[active=false]:pointer-events-none data-[active=false]:scale-95 data-[active=false]:opacity-0 data-[active=false]:duration-400 data-[active=false]:ease-[cubic-bezier(0.7,0,0.84,0)] data-[active=true]:translate-y-0 data-[active=true]:scale-100 data-[active=true]:opacity-100 data-[active=true]:ease-[cubic-bezier(0.23,1,0.32,1)] data-[direction=end]:bottom-4 data-[direction=end]:data-[active=false]:translate-y-full data-[direction=start]:top-4 data-[direction=start]:data-[active=false]:-translate-y-full rtl:translate-x-1/2 data-[direction=start]:[&_svg]:rotate-180",
        className
      )}
      render={render ?? <Button variant={variant} size={size} />}
      {...props}
    >
      {children ?? (
        <>
          <IconPlaceholder
            lucide="ArrowDownIcon"
            tabler="IconArrowDown"
            hugeicons="ArrowDown02Icon"
            phosphor="ArrowDownIcon"
            remixicon="RiArrowDownLine"
          />
          <span className="sr-only">{getUnreadLabel(direction, count)}</span>
        </>
      )}
      {count > 0 && (
        <Badge
          aria-hidden="true"
          data-slot="message-scroller-button-count"
          className="cn-message-scroller-button-count absolute"
        >
          {formatUnreadCount(count)}
        </Badge>
      )}
    </MessageScrollerPrimitive.Button>
  )
}

export {
  MessageScrollerProvider,
  MessageScroller,
  MessageScrollerViewport,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerHistory,
  MessageScrollerButton,
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerUnread,
  useMessageScrollerVisibility,
}
