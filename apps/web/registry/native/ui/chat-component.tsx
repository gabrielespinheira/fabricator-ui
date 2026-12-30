// Chat components on screen: the app's renderer for each call that matches a
// definition, with every state of the call as props, a line of text wherever
// it can't render, and the actions a host offers (respond, send, draft, open
// in a panel or full screen). Chain of Thought and Thread both render
// through it; on its own, `ChatComponents` supplies the list to any chain.
//
// React Native has no node to move, so a component opened in the panel or
// full screen renders there instead of its card, and mounts again. A
// renderer that must keep its place across the move (a film's time) keeps
// it outside the component. The web keeps one instance and never remounts.
import * as React from "react"
import { cn } from "cn"
import { Linking, View } from "react-native"
import Animated from "react-native-reanimated"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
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
} from "@/registry/fabricator/shared/lib/chat-component-model"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
} from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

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
  /**
   * Media: whether it plays, and how to pause it. While it plays, a card
   * scrolled away docks where the host puts it, and the dock's Close pauses it.
   */
  setPlaying?: (playing: boolean, pause?: () => void) => void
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

type ChatComponentBox = { y: number; height: number }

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
  /** The scroller's box in the window: a playing card that leaves it docks. */
  measureViewport?: () => ChatComponentBox | undefined
  /** Each artifact key's versions across the branch shown. */
  artifacts?: ChatArtifacts
}

/** What an outlet draws for a component away from its card, and its title. */
type ChatComponentNode = {
  node: React.ReactNode
  title: string
  /** Stops what it plays. */
  pause?: () => void
}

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
  return React.use(ChatComponentsContext) ?? undefined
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
  measureViewport,
  artifacts,
  children,
}: ChatComponentsProps) {
  const parent = React.use(ChatComponentsContext)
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
      ...(measureViewport ? { measureViewport } : {}),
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
      measureViewport,
      artifacts,
      ownOutlets,
    ]
  )
  return <ChatComponentsContext value={value}>{children}</ChatComponentsContext>
}

// ── The component's own context ─────────────────────────────────────────────

const ChatComponentContext =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  React.createContext<ChatComponentProps<any, any> | null>(null)

/** The same props the renderer got, for parts deeper in its tree. */
function useChatComponent<
  Definition = AnyChatComponent,
>(): ChatComponentPropsOf<Definition> {
  const context = React.use(ChatComponentContext)
  if (!context) {
    throw new Error("useChatComponent must be used inside a chat component.")
  }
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

type ChatComponentLineProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  status?: AgentStatus
  title: React.ReactNode
  /** Wraps the title instead of cutting it, for one whose end matters. */
  wrap?: boolean
  description?: React.ReactNode
  /** A button after the line: Show, Return, Retry. */
  action?: { label: string; onClick: () => void }
  /** Opens the output's URL in the browser. */
  href?: string
}

/** The line's words. They pulse while the call works. */
function ChatComponentLineText({
  status,
  wrap,
  children,
}: {
  status?: AgentStatus
  wrap?: boolean
  children: React.ReactNode
}) {
  const pulseStyle = usePulse(status === "running")
  return (
    <Animated.View className="min-w-0 shrink" style={pulseStyle}>
      <Text numberOfLines={wrap ? undefined : 1} className="cn-agent-line-text">
        {children}
      </Text>
    </Animated.View>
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
    <View
      data-slot="chat-component-line"
      className={cn(
        "cn-agent-line cn-chat-component-line min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <ChatComponentLineText status={status} wrap={wrap}>
        {title}
      </ChatComponentLineText>
      {description ? (
        <Text
          numberOfLines={1}
          className="cn-chat-component-line-description shrink-0"
        >
          {description}
        </Text>
      ) : null}
      {status === "error" ? (
        <Text data-status="error" className="cn-agent-line-result shrink-0">
          failed
        </Text>
      ) : null}
      {href ? (
        <Button
          variant="ghost"
          size="xs"
          accessibilityHint="Opens in the browser"
          className="cn-chat-component-line-action"
          onPress={() => void Linking.openURL(href)}
        >
          Open
        </Button>
      ) : null}
      {action ? (
        <Button
          variant="ghost"
          size="xs"
          className="cn-chat-component-line-action"
          onPress={action.onClick}
        >
          {action.label}
        </Button>
      ) : null}
    </View>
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

// ── Outlets ─────────────────────────────────────────────────────────────────

const subscribeNothing = () => () => {}

/** A component's content and title by id, for a host's panel. */
function useChatComponentNode(id: string | undefined) {
  const outlets = useChatComponents()?.outlets
  return React.useSyncExternalStore(
    outlets?.subscribe ?? subscribeNothing,
    () => (id === undefined ? undefined : outlets?.get(id))
  )
}

type ChatComponentOutletProps = React.ComponentProps<typeof View> & {
  /** The artifact key or step id the host opened. */
  id: string
}

/**
 * Where a host shows a component outside its card: the panel. It reads the
 * nearest `ChatComponents`, which a portal (a Sheet's, a Dialog's) leaves
 * behind: there, read `useChatComponentNode(id)` outside the portal and draw
 * its `node` inside.
 */
function ChatComponentOutlet({
  id,
  className,
  ...props
}: ChatComponentOutletProps) {
  const entry = useChatComponentNode(id)
  return (
    <View
      data-slot="chat-component-outlet"
      className={cn("cn-chat-component-outlet min-w-0", className)}
      {...props}
    >
      {entry?.node}
    </View>
  )
}

/** How often a playing card is checked against the scroller. */
const FOLLOW_MS = 250

/** A view's place in the window. It answers at once in the new architecture. */
function measureBox(view: React.ComponentRef<typeof View> | null) {
  let box: ChatComponentBox | undefined
  view?.measureInWindow((_x, y, _width, height) => {
    if (height > 0) box = { y, height }
  })
  return box
}

// ── The view ────────────────────────────────────────────────────────────────

type ChatComponentViewProps = {
  step: ChatCallStep | ChatDataStep
  entry: ChatComponentItem
}

/**
 * A call as its component: the card with every state, the pager across its
 * versions, and its place in the panel or full screen.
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
  const [height, setHeight] = React.useState(0)
  const [playing, setPlayingState] = React.useState(false)
  const cardRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const pauseRef = React.useRef<(() => void) | undefined>(undefined)

  // The version on screen: the one picked with the pager, else this call's.
  const version =
    view && view.state !== "merged"
      ? Math.min(selected ?? view.version, versions!.length)
      : undefined
  const shownStep = (
    version !== undefined ? versions![version - 1]!.step : step
  ) as ChatCallStep | ChatDataStep
  const state = React.useMemo(
    () => getChatComponentState(shownStep, definition),
    [shownStep, definition]
  )
  const hostDisplay = host.displayOf?.(id)
  const display: ChatComponentDisplay = fullscreen
    ? "fullscreen"
    : (hostDisplay ?? "inline")

  // While it plays, a card scrolled out of view docks, and comes back when
  // half of it is in view again, so a card at the edge doesn't flicker.
  const canDock =
    definition.displays.includes("pip") &&
    host.displays?.includes("pip") === true &&
    host.measureViewport !== undefined
  const followCard = React.useEffectEvent(() => {
    const card = measureBox(cardRef.current)
    const viewport = host.measureViewport?.()
    if (!card || !viewport) return
    const shown =
      (Math.min(card.y + card.height, viewport.y + viewport.height) -
        Math.max(card.y, viewport.y)) /
      card.height
    if (shown < 0.25 && playing && host.displayOf?.(id) === undefined)
      host.open?.(id, "pip")
    else if (shown >= 0.5 && host.displayOf?.(id) === "pip") host.close?.(id)
  })
  const isFollowed =
    canDock && !fullscreen && (playing || hostDisplay === "pip")
  React.useEffect(() => {
    if (!isFollowed) return
    const timer = setInterval(() => followCard(), FOLLOW_MS)
    return () => clearInterval(timer)
  }, [isFollowed])

  const fallback = getChatComponentFallback(state, definition)
  const title = definition.title ?? fallback.title
  const Renderer = entry.renderer
  const renders =
    view?.state !== "merged" &&
    !(view?.state === "replaced" && !shown) &&
    Boolean(Renderer) &&
    !state.invalid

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
        (item === "panel" && host.displays?.includes(item))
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
          respond: (output: unknown) =>
            host.respond!(step as ChatCallStep, output),
        }
      : {}),
    ...(host.send ? { send: host.send } : {}),
    ...(host.draft ? { draft: host.draft } : {}),
    ...(host.retry && isAgentStatusSettled(state.status)
      ? { retry: () => host.retry!(step) }
      : {}),
    ...(definition.displays.some(
      (item) => item === "fullscreen" || item === "panel"
    )
      ? {
          open: (next: Exclude<ChatComponentDisplay, "inline">) => {
            if (!definition.displays.includes(next)) return
            if (next === "fullscreen") setFullscreen(true)
            else if (next === "panel" && host.displays?.includes("panel")) {
              host.open?.(id, "panel")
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
    ...(canDock
      ? {
          setPlaying: (next: boolean, pause?: () => void) => {
            pauseRef.current = pause
            setPlayingState(next)
          },
        }
      : {}),
  }

  const content = renders ? (
    <ChatComponentContext value={props}>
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
        <React.Suspense
          fallback={
            <View
              data-slot="chat-component-loading"
              className="cn-chat-component-loading"
              style={{
                aspectRatio: state.size?.aspectRatio,
                height: state.size?.height,
              }}
            />
          }
        >
          {Renderer ? <Renderer {...props} /> : null}
        </React.Suspense>
      </ChatComponentBoundary>
    </ChatComponentContext>
  ) : null

  // The panel or the dock draws the component while it's there; the card
  // keeps a line. The list drops rows scrolled far away, and what they had out
  // stays where it is until its own Close.
  const isAway = (display === "panel" || display === "pip") && renders
  React.useEffect(() => {
    if (!isAway) return
    host.outlets.set(id, {
      node: content,
      title,
      pause: () => pauseRef.current?.(),
    })
  })
  React.useEffect(() => {
    if (!isAway) host.outlets.set(id, undefined)
  }, [host.outlets, id, isAway])

  if (view?.state === "merged") return null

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

  if (!renders) {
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

  return (
    <View
      ref={cardRef}
      data-slot="chat-component"
      data-display={display}
      className="cn-chat-component min-w-0"
      onLayout={
        display === "inline"
          ? (event) => setHeight(event.nativeEvent.layout.height)
          : undefined
      }
    >
      {display === "inline" ? (
        content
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
        <View
          data-slot="chat-component-placeholder"
          className="cn-chat-component-placeholder items-center justify-center"
          style={
            height > 0
              ? { minHeight: height }
              : { aspectRatio: state.size?.aspectRatio }
          }
        >
          <ChatComponentLine
            title={title}
            description={
              display === "pip"
                ? "Playing above the composer"
                : "Shown full screen"
            }
          />
        </View>
      )}
      {fullscreen ? (
        <Sheet open onOpenChange={(open) => !open && setFullscreen(false)}>
          <SheetContent side="bottom" className="cn-chat-component-fullscreen">
            <SheetHeader>
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            <SheetSurfaceScrollView>
              <View className="cn-chat-component-fullscreen-body">
                {content}
              </View>
            </SheetSurfaceScrollView>
          </SheetContent>
        </Sheet>
      ) : null}
    </View>
  )
}

// ── A step, wherever the chain puts it ──────────────────────────────────────

type ChatComponentStepProps = {
  step: ChatStep
  /**
   * Where the chain draws the step. On the rail a `step` component is the
   * body of its line, and a `pinned` or `composer` one leaves a line; pinned
   * under the chain and in the composer it's the component itself.
   */
  where: "rail" | "pinned" | "composer"
}

/** A matched step as its component, or null when nothing matches it. */
function ChatComponentStep({ step, where }: ChatComponentStepProps) {
  const entry = useChatComponentEntry(step)
  if (!entry || (!isCall(step) && !isData(step))) return null
  const definition = entry.definition as AnyChatComponent
  if (where !== "rail" || definition.placement === "step") {
    if (where === "rail") {
      return <ChatComponentRailStep step={step} entry={entry} />
    }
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
        <View className="cn-chat-component-rail-body">
          <ChatComponentView step={step} entry={entry} />
        </View>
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
