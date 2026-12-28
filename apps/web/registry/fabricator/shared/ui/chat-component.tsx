"use client"

// Chat components on screen: the app's renderer for each call that matches a
// definition, with every state of the call as props, a line of text wherever
// it can't render, and the actions a host offers (respond, send, draft, open
// in a panel or a dock). Chain of Thought and Thread both render through it;
// on its own, `ChatComponents` supplies the list to any chain.
//
// A component renders once into a node of its own, and that node moves
// between the card, the panel, the dock and full screen, so a playing film
// never restarts when it changes place.
import * as React from "react"
import { cn } from "cn"
import { createPortal } from "react-dom"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/bases/__base__/lib/agent-status-model"
import {
  type AnyChatComponent,
  type ChatArtifacts,
  type ChatCallStep,
  type ChatComponent,
  type ChatComponentDisplay,
  type ChatComponentEntry,
  type ChatComponentState,
  type ChatDataStep,
  type ChatReference,
  type ChatStep,
  getArtifactView,
  getChatComponentFallback,
  getChatComponentPlacement,
  getChatComponentState,
  matchChatComponent,
} from "@/registry/bases/__base__/lib/chat-component-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
} from "@/registry/bases/__base__/ui/agent-status"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"

// ── Props ───────────────────────────────────────────────────────────────────

type ChatComponentSendOptions = { references?: readonly ChatReference[] }

type ChatComponentArtifact = {
  key: string
  version: number
  versions: number
  select: (version: number) => void
}

/** What a renderer gets: the call's state, plus what the host can do with it. */
type ChatComponentProps<
  Input = Record<string, unknown>,
  Output = unknown,
> = ChatComponentState<Input, Output> & {
  definition: ChatComponent<Input, Output>
  display: ChatComponentDisplay
  /** The displays it can move to here: its own, where the host has them. */
  displays: readonly ChatComponentDisplay[]
  /** Versions of the same artifact across the thread, with a pager. */
  artifact?: ChatComponentArtifact
  // Each is undefined where the host can't do it, so its button isn't drawn.
  /** Answers an `ask` component while the run waits on it. */
  respond?: (output: Output) => void
  /** Sends a message as the person: "Continue with take 2". */
  send?: (text: string, options?: ChatComponentSendOptions) => void
  /** Puts text and reference chips in the composer without sending. */
  draft?: (text: string, options?: ChatComponentSendOptions) => void
  open?: (display: Exclude<ChatComponentDisplay, "inline">) => void
  /** Returns the component to its card. */
  close?: () => void
  /** Runs the call again with the same input. */
  retry?: () => void
  /** Media: whether it plays, so a host can dock it when it scrolls away. */
  setPlaying?: (playing: boolean) => void
}

/** A definition's props: `ChatComponentPropsOf<typeof poster>`. */
type ChatComponentPropsOf<Definition> =
  Definition extends ChatComponent<infer Input, infer Output>
    ? ChatComponentProps<Input, Output>
    : never

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ChatComponentRenderer = React.ComponentType<ChatComponentProps<any, any>>

/** One entry of `components`: `poster.render(PosterCard)`. */
type ChatComponentItem = ChatComponentEntry<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any,
  ChatComponentRenderer | null | undefined
>

// ── Host ────────────────────────────────────────────────────────────────────

type ChatComponentHostDisplay = "panel" | "pip"

/** What a host does for its components. Thread fills all of it. */
type ChatComponentHost = {
  respond?: (step: ChatCallStep, output: unknown) => void
  send?: (text: string, options?: ChatComponentSendOptions) => void
  draft?: (text: string, options?: ChatComponentSendOptions) => void
  retry?: (step: ChatCallStep | ChatDataStep) => void
  /** Displays the host adds to inline and full screen. */
  displays?: readonly ChatComponentHostDisplay[]
  /** Where a component shows, by its artifact key or its step id. */
  displayOf?: (id: string) => ChatComponentHostDisplay | undefined
  open?: (id: string, display: ChatComponentHostDisplay) => void
  close?: (id: string) => void
  /** Each artifact key's versions across the branch shown. */
  artifacts?: ChatArtifacts
}

/** A component's node, and its title for the panel and the dock. */
type ChatComponentNode = { node: HTMLElement; title: string }

type OutletStore = {
  get: (id: string) => ChatComponentNode | undefined
  set: (id: string, entry: ChatComponentNode | undefined) => void
  subscribe: (listener: () => void) => () => void
}

function createOutletStore(): OutletStore {
  const nodes = new Map<string, ChatComponentNode>()
  const listeners = new Set<() => void>()
  return {
    get: (id) => nodes.get(id),
    set: (id, entry) => {
      if (entry) nodes.set(id, entry)
      else nodes.delete(id)
      for (const listener of listeners) listener()
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

type ChatComponentsValue = ChatComponentHost & {
  components: readonly ChatComponentItem[]
  outlets: OutletStore
}

const ChatComponentsContext = React.createContext<ChatComponentsValue | null>(
  null
)

/** The components and host around a chain; undefined outside one. */
function useChatComponents() {
  return React.useContext(ChatComponentsContext) ?? undefined
}

type ChatComponentsProps = ChatComponentHost & {
  /** Each definition with its renderer: `[poster.render(PosterCard)]`. */
  components?: readonly ChatComponentItem[]
  children?: React.ReactNode
}

/**
 * Supplies components and a host to the chains inside. A provider inside
 * another adds to it: Thread binds `respond` and `retry` per reply.
 */
function ChatComponents({
  components,
  respond,
  send,
  draft,
  retry,
  displays,
  displayOf,
  open,
  close,
  artifacts,
  children,
}: ChatComponentsProps) {
  const parent = React.useContext(ChatComponentsContext)
  const [ownOutlets] = React.useState(createOutletStore)
  const value = React.useMemo<ChatComponentsValue>(
    () => ({
      ...parent,
      ...(respond ? { respond } : {}),
      ...(send ? { send } : {}),
      ...(draft ? { draft } : {}),
      ...(retry ? { retry } : {}),
      ...(displays ? { displays } : {}),
      ...(displayOf ? { displayOf } : {}),
      ...(open ? { open } : {}),
      ...(close ? { close } : {}),
      ...(artifacts ? { artifacts } : {}),
      components: components ?? parent?.components ?? [],
      outlets: parent?.outlets ?? ownOutlets,
    }),
    [
      parent,
      components,
      respond,
      send,
      draft,
      retry,
      displays,
      displayOf,
      open,
      close,
      artifacts,
      ownOutlets,
    ]
  )
  return (
    <ChatComponentsContext.Provider value={value}>
      {children}
    </ChatComponentsContext.Provider>
  )
}

// ── The component's own context ─────────────────────────────────────────────

const ChatComponentContext = React.createContext<ChatComponentProps<
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any
> | null>(null)

/** The same props the renderer got, for parts deeper in its tree. */
function useChatComponent<
  Definition = AnyChatComponent,
>(): ChatComponentPropsOf<Definition> {
  const context = React.useContext(ChatComponentContext)
  if (!context)
    throw new Error("useChatComponent must be used inside a chat component.")
  return context as ChatComponentPropsOf<Definition>
}

// ── Matching ────────────────────────────────────────────────────────────────

const isCall = (step: ChatStep): step is ChatCallStep => step.type === "tool"
const isData = (step: ChatStep): step is ChatDataStep => step.type === "data"

/** The entry that renders a step, from the nearest `ChatComponents`. */
function useChatComponentEntry(step: ChatStep) {
  const host = useChatComponents()
  if (!host || (!isCall(step) && !isData(step))) return undefined
  return matchChatComponent(step, host.components)
}

/**
 * A chain's `isPinned`, plus every step whose component is `pinned`: those
 * show under the chain, and their line stays on the rail.
 */
function useChatComponentPinning<Step extends ChatStep>(
  isPinned?: (step: Step) => boolean,
  components?: readonly ChatComponentItem[]
) {
  const host = useChatComponents()
  const list = components ?? host?.components
  return React.useMemo(() => {
    if (!list?.length) return isPinned
    return (step: Step) =>
      (isPinned?.(step) ?? false) ||
      getChatComponentPlacement(step, list) === "pinned"
  }, [list, isPinned])
}

// ── Lines ───────────────────────────────────────────────────────────────────

type ChatComponentLineProps = Omit<React.ComponentProps<"div">, "title"> & {
  status?: AgentStatus
  title: React.ReactNode
  /** Wraps the title instead of cutting it, for one whose end matters. */
  wrap?: boolean
  description?: React.ReactNode
  /** A button after the line: Show, Return, Retry. */
  action?: { label: string; onClick: () => void }
  /** Opens the output's URL in a new tab. */
  href?: string
}

/** The words of a line, shimmering while the call runs. */
function ChatComponentLineText({
  status,
  wrap,
  children,
}: {
  status?: AgentStatus
  wrap?: boolean
  children: React.ReactNode
}) {
  return (
    <span
      className={cn(
        "cn-agent-line-text min-w-0",
        !wrap && "truncate",
        status === "running" && "motion-shimmer"
      )}
    >
      {children}
    </span>
  )
}

/**
 * A component as one line of the reply: where there's no renderer, the input
 * is invalid or the component threw, and where it shows elsewhere.
 */
function ChatComponentLine({
  status,
  title,
  wrap,
  description,
  action,
  href,
  className,
  ...props
}: ChatComponentLineProps) {
  return (
    <div
      data-slot="chat-component-line"
      className={cn(
        "cn-agent-line cn-chat-component-line flex min-w-0 items-center",
        className
      )}
      {...props}
    >
      <ChatComponentLineText status={status} wrap={wrap}>
        {title}
      </ChatComponentLineText>
      {description ? (
        <span className="cn-chat-component-line-description shrink-0">
          {description}
        </span>
      ) : null}
      {status === "error" ? (
        <span
          data-status="error"
          className="cn-agent-line-result flex shrink-0 items-center"
        >
          failed
        </span>
      ) : null}
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "ghost", size: "xs" }),
            "cn-chat-component-line-action"
          )}
        >
          Open
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : null}
      {action ? (
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: "ghost", size: "xs" }),
            "cn-chat-component-line-action"
          )}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  )
}

type BoundaryProps = {
  fallback: React.ReactNode
  resetKey: unknown
  children: React.ReactNode
}

/** A component that throws becomes its line; the thread never breaks. */
class ChatComponentBoundary extends React.Component<
  BoundaryProps,
  { failed: boolean; key: unknown }
> {
  state = { failed: false, key: this.props.resetKey }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  static getDerivedStateFromProps(
    props: BoundaryProps,
    state: { failed: boolean; key: unknown }
  ) {
    // A new version or state of the call tries the component again.
    return props.resetKey !== state.key
      ? { failed: false, key: props.resetKey }
      : null
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

// ── Moving without restarting ───────────────────────────────────────────────

const subscribeNothing = () => () => {}

/** False while hydrating, so the server's markup and the first client render agree. */
function useHydrated() {
  return React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false
  )
}

/** Attaches a component's node to the element it's given. */
function attachNode(node: HTMLElement | undefined) {
  return (element: HTMLElement | null) => {
    if (element && node && node.parentElement !== element)
      element.appendChild(node)
  }
}

type ChatComponentOutletProps = React.ComponentProps<"div"> & {
  /** The artifact key or step id the host opened. */
  id: string
}

/** A component's node and title by id, for a host's panel and dock. */
function useChatComponentNode(id: string | undefined) {
  const outlets = useChatComponents()?.outlets
  return React.useSyncExternalStore(
    outlets?.subscribe ?? subscribeNothing,
    () => (id === undefined ? undefined : outlets?.get(id)),
    () => undefined
  )
}

/** Where a host shows a component outside its card: the panel, the dock. */
function ChatComponentOutlet({
  id,
  className,
  ...props
}: ChatComponentOutletProps) {
  const node = useChatComponentNode(id)?.node
  const ref = React.useMemo(() => attachNode(node), [node])
  return (
    <div
      ref={ref}
      data-slot="chat-component-outlet"
      className={cn("cn-chat-component-outlet min-w-0", className)}
      {...props}
    />
  )
}

// ── The view ────────────────────────────────────────────────────────────────

type ChatComponentViewProps = {
  step: ChatCallStep | ChatDataStep
  entry: ChatComponentItem
}

/**
 * A call as its component: the card with every state, the pager across its
 * versions, and its place in the panel, the dock or full screen.
 */
function ChatComponentView({ step, entry }: ChatComponentViewProps) {
  const host = useChatComponents()!
  const definition = entry.definition as AnyChatComponent
  const view = host.artifacts
    ? getArtifactView(host.artifacts, step.id)
    : undefined
  const versions = view
    ? host.artifacts!.byKey.get(view.key)!.versions
    : undefined
  const id = view?.key ?? step.id

  const [selected, setSelected] = React.useState<number>()
  const [shown, setShown] = React.useState(false)
  const [fullscreen, setFullscreen] = React.useState(false)
  const [playing, setPlayingState] = React.useState(false)
  const hydrated = useHydrated()
  const [node] = React.useState(() => {
    if (typeof document === "undefined") return undefined
    const element = document.createElement("div")
    element.style.display = "contents"
    return element
  })
  const cardRef = React.useRef<HTMLDivElement>(null)
  const heightRef = React.useRef(0)
  // Docked by the person: it stays until they close it, wherever the card is.
  const dockedByHand = React.useRef(false)

  // The version on screen: the one picked with the pager, else this call's.
  const version =
    view && view.state !== "merged"
      ? Math.min(selected ?? view.version, versions!.length)
      : undefined
  const shownStep = version !== undefined ? versions![version - 1]!.step : step
  const state = React.useMemo(
    () => getChatComponentState(shownStep, definition),
    [shownStep, definition]
  )
  const hostDisplay = host.displayOf?.(id)
  if (hostDisplay !== "pip") dockedByHand.current = false
  const display: ChatComponentDisplay = fullscreen
    ? "fullscreen"
    : (hostDisplay ?? "inline")

  // The node is what moves; the outlets find it by id.
  const nodeTitle =
    definition.title ?? getChatComponentFallback(state, definition).title
  React.useEffect(() => {
    if (!node) return
    host.outlets.set(id, { node, title: nodeTitle })
    return () => host.outlets.set(id, undefined)
  }, [host.outlets, id, node, nodeTitle])

  // While it plays, a card scrolled out of view docks above the composer, and
  // comes back when the card scrolls into view. The dock's Close pauses it.
  const canDock = host.displays?.includes("pip") && host.open && host.close
  React.useEffect(() => {
    const card = cardRef.current
    if (
      !canDock ||
      !playing ||
      !card ||
      typeof IntersectionObserver === "undefined"
    )
      return
    // Docks once most of the card has scrolled away, and returns once half of
    // it is back, so a card at the edge doesn't flicker between the two.
    const observer = new IntersectionObserver(
      ([record]) => {
        if (!record) return
        const shown = record.isIntersecting ? record.intersectionRatio : 0
        if (shown < 0.25 && host.displayOf?.(id) === undefined)
          host.open!(id, "pip")
        if (
          shown >= 0.5 &&
          host.displayOf?.(id) === "pip" &&
          !dockedByHand.current
        )
          host.close!(id)
      },
      { threshold: [0, 0.25, 0.5, 1] }
    )
    observer.observe(card)
    return () => observer.disconnect()
  }, [canDock, playing, host, id])

  // Its card keeps the height it had, so moving it away never shifts the reply.
  React.useEffect(() => {
    const card = cardRef.current
    if (!card || display !== "inline" || typeof ResizeObserver === "undefined")
      return
    const observer = new ResizeObserver(() => {
      heightRef.current = card.offsetHeight
    })
    observer.observe(card)
    return () => observer.disconnect()
  }, [display])

  if (view?.state === "merged") return null

  const fallback = getChatComponentFallback(state, definition)
  const title = definition.title ?? fallback.title

  if (view?.state === "replaced" && !shown) {
    return (
      <ChatComponentLine
        status={isAgentStatusSettled(state.status) ? undefined : state.status}
        title={`${title} v${view.version}`}
        description={`replaced by v${view.latest}`}
        action={{ label: "Show", onClick: () => setShown(true) }}
      />
    )
  }

  const Renderer = entry.renderer
  if (!Renderer || state.invalid) {
    return (
      <ChatComponentLine
        status={state.invalid ? "warning" : state.status}
        title={fallback.title}
        href={fallback.url}
        action={
          host.retry && state.status === "error"
            ? { label: "Retry", onClick: () => host.retry!(step) }
            : undefined
        }
      />
    )
  }

  const waiting =
    definition.mode === "ask" &&
    isCall(step) &&
    !isAgentStatusSettled(step.status) &&
    state.inputComplete
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const props: ChatComponentProps<any, any> = {
    ...state,
    definition,
    display,
    displays: definition.displays.filter(
      (item) =>
        item === "inline" ||
        item === "fullscreen" ||
        host.displays?.includes(item)
    ),
    ...(view && view.state !== "replaced"
      ? {
          artifact: {
            key: view.key,
            version: version!,
            versions: versions!.length,
            select: (next: number) =>
              setSelected(Math.max(1, Math.min(next, versions!.length))),
          },
        }
      : {}),
    ...(waiting && host.respond
      ? {
          respond: (output: unknown) => host.respond!(step, output),
        }
      : {}),
    ...(host.send ? { send: host.send } : {}),
    ...(host.draft ? { draft: host.draft } : {}),
    ...(host.retry && isAgentStatusSettled(state.status)
      ? { retry: () => host.retry!(step) }
      : {}),
    ...(definition.displays.some((item) => item !== "inline")
      ? {
          open: (next: Exclude<ChatComponentDisplay, "inline">) => {
            if (!definition.displays.includes(next)) return
            if (next === "fullscreen") setFullscreen(true)
            else if (host.displays?.includes(next)) {
              dockedByHand.current = next === "pip"
              host.open?.(id, next)
            }
          },
        }
      : {}),
    ...(display !== "inline"
      ? {
          close: () => {
            if (display === "fullscreen") setFullscreen(false)
            else host.close?.(id)
          },
        }
      : {}),
    ...(canDock && definition.displays.includes("pip")
      ? {
          setPlaying: setPlayingState,
        }
      : {}),
  }

  const loading = (
    <div
      data-slot="chat-component-loading"
      className="cn-chat-component-loading"
      style={{
        aspectRatio: state.size?.aspectRatio,
        height: state.size?.height,
      }}
    />
  )

  // The server and hydration draw the loading block, never the app's
  // component: error boundaries don't run on the server, so a component that
  // throws there would fail a static build (Next.js prerender, any SSG).
  if (!hydrated || !node) {
    return (
      <div
        data-slot="chat-component"
        data-display="inline"
        className="cn-chat-component min-w-0"
      >
        {loading}
      </div>
    )
  }

  const content = (
    <ChatComponentContext.Provider value={props}>
      <ChatComponentBoundary
        resetKey={`${shownStep.id}:${state.status}`}
        fallback={
          <ChatComponentLine
            status="warning"
            title={`Couldn't show ${title}`}
            href={fallback.url}
          />
        }
      >
        <React.Suspense fallback={loading}>
          <Renderer {...props} />
        </React.Suspense>
      </ChatComponentBoundary>
    </ChatComponentContext.Provider>
  )

  return (
    <>
      {createPortal(content, node)}
      <div
        ref={cardRef}
        data-slot="chat-component"
        data-display={display}
        data-chat-component={id}
        className="cn-chat-component min-w-0"
      >
        {display === "inline" ? (
          <div ref={attachNode(node)} className="contents" />
        ) : display === "panel" ? (
          <ChatComponentLine
            title={title}
            description="Shown in the panel"
            action={
              host.close
                ? { label: "Return", onClick: () => host.close!(id) }
                : undefined
            }
          />
        ) : (
          <div
            data-slot="chat-component-placeholder"
            className="cn-chat-component-placeholder flex items-center justify-center"
            style={{ minHeight: heightRef.current || undefined }}
          >
            <ChatComponentLine
              title={title}
              description={
                display === "pip" ? "Playing in the dock" : "Shown full screen"
              }
            />
          </div>
        )}
      </div>
      {fullscreen ? (
        <Dialog open onOpenChange={(open) => !open && setFullscreen(false)}>
          <DialogContent className="cn-chat-component-fullscreen">
            <DialogTitle className="sr-only">{title}</DialogTitle>
            <div
              ref={attachNode(node)}
              className="cn-chat-component-fullscreen-body min-h-0"
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  )
}

// ── A step, wherever the chain puts it ──────────────────────────────────────

type ChatComponentStepProps = {
  step: ChatStep
  /**
   * Where the chain draws the step. Among the work (`rail`) a `step`
   * component is the body of its line, and a `pinned` or `composer` one
   * leaves a line; `pinned` and `composer` draw the component itself.
   */
  where: "rail" | "pinned" | "composer"
}

/** A matched step as its component, or null when nothing matches it. */
function ChatComponentStep({ step, where }: ChatComponentStepProps) {
  const entry = useChatComponentEntry(step)
  if (!entry || (!isCall(step) && !isData(step))) return null
  const definition = entry.definition as AnyChatComponent
  if (where !== "rail" || definition.placement === "step") {
    if (where === "rail")
      return <ChatComponentRailStep step={step} entry={entry} />
    return <ChatComponentView step={step} entry={entry} />
  }
  const state = getChatComponentState(step, definition)
  return (
    <ChatComponentLine
      data-step={step.id}
      status={state.status}
      title={state.text}
      // A question's line ends with the person's answer.
      wrap={definition.mode === "ask"}
    />
  )
}

function ChatComponentRailStep({ step, entry }: ChatComponentViewProps) {
  const state = getChatComponentState(
    step,
    entry.definition as AnyChatComponent
  )
  return (
    <AgentDisclosure data-step={step.id} status={state.status}>
      <AgentDisclosureTrigger className="cn-agent-line">
        <ChatComponentLineText status={state.status}>
          {state.text}
        </ChatComponentLineText>
        <AgentDisclosureChevron direction="end" />
      </AgentDisclosureTrigger>
      <AgentDisclosurePanel className="cn-agent-line-panel">
        <div className="cn-chat-component-rail-body">
          <ChatComponentView step={step} entry={entry} />
        </div>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

export {
  ChatComponentLine,
  ChatComponentOutlet,
  ChatComponents,
  ChatComponentStep,
  ChatComponentView,
  useChatComponent,
  useChatComponentEntry,
  useChatComponentNode,
  useChatComponentPinning,
  useChatComponents,
  type ChatComponentArtifact,
  type ChatComponentHost,
  type ChatComponentHostDisplay,
  type ChatComponentItem,
  type ChatComponentProps,
  type ChatComponentPropsOf,
  type ChatComponentRenderer,
  type ChatComponentSendOptions,
}
