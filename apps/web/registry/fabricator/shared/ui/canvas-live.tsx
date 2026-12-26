"use client"

// Several people on one Canvas: their pointers and what they've selected,
// who's here, and comments pinned to nodes or to a spot. Your app brings the
// port the messages travel through; there's no server in here.
//
// Who wins when two people change the same thing, joining and coming back
// after a lost connection are in lib/canvas-live-model.ts, shared with React
// Native.
import * as React from "react"
import { cn } from "cn"

import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import { getInitials } from "@/registry/bases/__base__/lib/avatar-model"
import {
  type CanvasApi,
  type CanvasController,
} from "@/registry/bases/__base__/lib/canvas-controller"
import {
  type CanvasLiveLabels,
  createCommentKit,
  formatCommentTime,
} from "@/registry/bases/__base__/lib/canvas-live-kit"
import {
  type CanvasComment,
  type CanvasCommentMessage,
  type CanvasPeer,
  type CanvasRoomActions,
  type CanvasRoomOptions,
  type CanvasRoomState,
  createCanvasRoom,
  getCanvasRoom,
  openCanvasRoom,
} from "@/registry/bases/__base__/lib/canvas-live-model"
import { type CanvasPosition } from "@/registry/bases/__base__/lib/canvas-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import { getPaletteVariables } from "@/registry/bases/__base__/lib/palette-model"
import { useTracked } from "@/registry/bases/__base__/lib/tracked-store"
import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/registry/bases/__base__/ui/avatar"
import { Button } from "@/registry/bases/__base__/ui/button"
import { CanvasLayer } from "@/registry/bases/__base__/ui/canvas"
import {
  CanvasContextError,
  useCanvasContext,
} from "@/registry/bases/__base__/ui/canvas-context"
import { type CanvasPartProps } from "@/registry/bases/__base__/ui/canvas-panels"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/bases/__base__/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { Sheet, SheetContent } from "@/registry/bases/__base__/ui/sheet"
import { toast } from "@/registry/bases/__base__/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

const ICONS = {
  comment: (
    <IconPlaceholder
      lucide="MessageCircleIcon"
      tabler="IconMessageCircle"
      hugeicons="Comment01Icon"
      phosphor="ChatCircleIcon"
      remixicon="RiChat1Line"
      aria-hidden
    />
  ),
  send: (
    <IconPlaceholder
      lucide="ArrowUpIcon"
      tabler="IconArrowUp"
      hugeicons="ArrowUp02Icon"
      phosphor="ArrowUpIcon"
      remixicon="RiArrowUpLine"
      aria-hidden
    />
  ),
  resolve: (
    <IconPlaceholder
      lucide="CheckIcon"
      tabler="IconCheck"
      hugeicons="Tick02Icon"
      phosphor="CheckIcon"
      remixicon="RiCheckLine"
      aria-hidden
    />
  ),
  reopen: (
    <IconPlaceholder
      lucide="RotateCcwIcon"
      tabler="IconRotate"
      hugeicons="RotateLeft01Icon"
      phosphor="ArrowCounterClockwiseIcon"
      remixicon="RiRestartLine"
      aria-hidden
    />
  ),
  close: (
    <IconPlaceholder
      lucide="XIcon"
      tabler="IconX"
      hugeicons="Cancel01Icon"
      phosphor="XIcon"
      remixicon="RiCloseLine"
      aria-hidden
    />
  ),
  more: (
    <IconPlaceholder
      lucide="MoreHorizontalIcon"
      tabler="IconDots"
      hugeicons="MoreHorizontalCircle01Icon"
      phosphor="DotsThreeIcon"
      remixicon="RiMoreLine"
      aria-hidden
    />
  ),
  offline: (
    <IconPlaceholder
      lucide="WifiOffIcon"
      tabler="IconWifiOff"
      hugeicons="WifiDisconnected01Icon"
      phosphor="WifiSlashIcon"
      remixicon="RiWifiOffLine"
      aria-hidden
    />
  ),
}

// MARK: The room

type CanvasLiveState = CanvasRoomState & CanvasRoomActions

/**
 * Puts a canvas in a room with everyone the port reaches, for as long as the
 * component is there. Returns who's here, the comments and what to do with
 * them. Keep `port` the same between renders: a new one joins again.
 */
function useCanvasLive(
  controller: CanvasController,
  options: CanvasRoomOptions
): CanvasLiveState {
  const canvas = useCanvasContext("useCanvasLive", controller)
  const room = openCanvasRoom(canvas, options)
  React.useLayoutEffect(() => room.setOptions(options), [room, options])
  const { port } = options
  React.useEffect(() => room.connect(), [room, port])
  return useTracked(room.store)
}

function findRoom(part: string, api: CanvasApi) {
  const room = getCanvasRoom(api)
  if (!room)
    throw new CanvasContextError(
      part,
      `${part} needs a room: call useCanvasLive(canvas, { port, person }) for its canvas.`
    )
  return room
}

/** The room a canvas is in, from anywhere below `useCanvasLive`. */
function useCanvasRoom(controller?: CanvasController): CanvasLiveState {
  const { api } = useCanvasContext("useCanvasRoom", controller)
  return useTracked(findRoom("useCanvasRoom", api).store)
}

// MARK: On the canvas

/** Draws at places on the canvas, always at the same size on screen. */
function CanvasFixedLayer({ children }: { children: React.ReactNode }) {
  const { api } = useCanvasContext("CanvasLive")
  const attach = React.useCallback(
    (layer: HTMLDivElement | null) => {
      if (!layer) return
      let last = 0
      const write = () => {
        const { zoom } = api.getViewport()
        if (zoom === last) return
        last = zoom
        layer.style.setProperty("--canvas-live-scale", String(1 / zoom))
      }
      write()
      return api.subscribeToViewport(write)
    },
    [api]
  )
  return (
    <CanvasLayer>
      <div
        ref={attach}
        data-slot="canvas-live-layer"
        className="cn-canvas-live-layer pointer-events-none absolute top-0 left-0"
      >
        {children}
      </div>
    </CanvasLayer>
  )
}

/** Tells the room where the pointer is while it's over the canvas. */
function usePointerReport(
  element: React.RefObject<HTMLElement | null>,
  api: CanvasApi,
  setCursor: CanvasRoomActions["setCursor"]
) {
  React.useEffect(() => {
    const frame = element.current?.closest<HTMLElement>("[data-slot=canvas]")
    if (!frame) return
    let at: CanvasPosition | null = null
    const tell = () => setCursor(at && api.screenToCanvas(at))
    const handleMove = ({ clientX, clientY }: PointerEvent) => {
      at = { x: clientX, y: clientY }
      tell()
    }
    const handleLeave = () => {
      if (!at) return
      at = null
      tell()
    }
    // A finger that's lifted points nowhere.
    const handleUp = ({ pointerType }: PointerEvent) => {
      if (pointerType === "touch") handleLeave()
    }
    const signal = { passive: true, capture: true }
    frame.addEventListener("pointermove", handleMove, signal)
    frame.addEventListener("pointerleave", handleLeave, { passive: true })
    frame.addEventListener("pointerup", handleUp, signal)
    frame.addEventListener("pointercancel", handleUp, signal)
    // Scrolling moves the canvas under a pointer that stays where it is.
    const stop = api.subscribeToViewport(() => {
      if (at) tell()
    })
    return () => {
      frame.removeEventListener("pointermove", handleMove, signal)
      frame.removeEventListener("pointerleave", handleLeave)
      frame.removeEventListener("pointerup", handleUp, signal)
      frame.removeEventListener("pointercancel", handleUp, signal)
      stop()
      handleLeave()
    }
  }, [element, api, setCursor])
}

/** One person's pointer, with their name on it. */
function CanvasCursor({ peer, api }: { peer: CanvasPeer; api: CanvasApi }) {
  const { cursors } = findRoom("CanvasLive", api)
  const getPoint = () => cursors.get().get(peer.clientId) ?? null
  const point = React.useSyncExternalStore(
    cursors.subscribe,
    getPoint,
    getPoint
  )
  if (!point) return null
  return (
    <div
      // Who's here is said by CanvasPeople; a place that moves says nothing.
      aria-hidden
      data-slot="canvas-cursor"
      className="cn-canvas-cursor absolute top-0 left-0"
      style={{
        translate: `${point.x}px ${point.y}px`,
        ...getPaletteVariables(peer.color),
      }}
    >
      <div className="cn-canvas-cursor-mark absolute top-0 left-0 flex">
        <svg
          viewBox="0 0 16 16"
          aria-hidden
          className="cn-canvas-cursor-arrow shrink-0"
        >
          <path d="M1.5 1.5 L14 6.6 L8.4 8.4 L6.6 14 Z" />
        </svg>
        <span className="cn-canvas-cursor-name truncate">{peer.name}</span>
      </div>
    </div>
  )
}

/**
 * Shows the others on a canvas: their pointers, moving as they do. What they
 * select gets a ring in their colour by itself. Goes inside `<Canvas>`.
 */
function CanvasLive() {
  const { api } = useCanvasContext("CanvasLive")
  const { people, setCursor } = useCanvasRoom()
  const element = React.useRef<HTMLSpanElement>(null)
  usePointerReport(element, api, setCursor)
  return (
    <>
      <span ref={element} hidden />
      <CanvasFixedLayer>
        {people.map((peer) => (
          <CanvasCursor key={peer.clientId} peer={peer} api={api} />
        ))}
      </CanvasFixedLayer>
    </>
  )
}

// MARK: Who's here

/** One of each person, however many windows they have open. */
function getPersons(people: readonly CanvasPeer[]): CanvasPeer[] {
  const byId = new Map(people.map((peer) => [peer.id, peer]))
  return [...byId.values()]
}

/**
 * The people on the canvas with you. Press one to see what they see. While
 * the connection is gone it says so instead.
 */
function CanvasPeople({
  controller,
  max = 4,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> &
  CanvasPartProps & {
    /** How many show before the rest go behind a number. */
    max?: number
  }) {
  const { people, status, labels, goTo } = useCanvasRoom(controller)
  const [isOpen, setOpen] = React.useState(false)
  const persons = getPersons(people)
  // One more takes the room its number would.
  const shown = persons.length > max + 1 ? persons.slice(0, max) : persons
  const rest = persons.slice(shown.length)

  return (
    <div
      data-slot="canvas-people"
      role="group"
      aria-label={labels.people}
      className={cn("cn-canvas-people flex items-center", className)}
      {...props}
    >
      {status === "offline" ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="cn-canvas-people-offline"
              />
            }
          >
            {ICONS.offline}
            <span role="status">{labels.offline}</span>
          </TooltipTrigger>
          <TooltipContent>{labels.offlineNote}</TooltipContent>
        </Tooltip>
      ) : (
        persons.length > 0 && (
          <AvatarGroup>
            {shown.map((peer) => (
              <Avatar
                key={peer.id}
                render={<button type="button" />}
                role="button"
                src={peer.avatar}
                alt={peer.name}
                fallback={<CanvasInitials name={peer.name} />}
                tooltip={peer.name}
                aria-label={labels.goTo(peer.name)}
                onClick={() => goTo(peer.clientId)}
                className="cn-canvas-person"
                style={getPaletteVariables(peer.color)}
              />
            ))}
            {rest.length > 0 && (
              <Popover open={isOpen} onOpenChange={setOpen}>
                <PopoverTrigger
                  nativeButton={false}
                  render={<AvatarGroupCount className="cursor-pointer" />}
                  aria-label={labels.others(rest.length)}
                >
                  +{rest.length}
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  aria-label={labels.people}
                  className="cn-canvas-people-popover"
                >
                  <ul>
                    {rest.map((peer) => (
                      <li key={peer.id}>
                        <button
                          type="button"
                          className="cn-canvas-people-row flex w-full items-center text-start"
                          onClick={() => {
                            setOpen(false)
                            goTo(peer.clientId)
                          }}
                        >
                          <CanvasFace person={peer} />
                          <span className="min-w-0 flex-1 truncate">
                            {peer.name}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </PopoverContent>
              </Popover>
            )}
          </AvatarGroup>
        )
      )}
    </div>
  )
}

/**
 * Initials as a picture of someone. In a button that's named after what it
 * does, letters that aren't in its name would be read as another one.
 */
function CanvasInitials({ name }: { name: string }) {
  return (
    <span data-initials={getInitials(name)} className="cn-canvas-initials" />
  )
}

/** Someone's picture or initials beside their name, in their colour. */
function CanvasFace({
  person,
  className,
}: {
  person: CanvasCommentMessage["author"]
  className?: string
}) {
  return (
    <Avatar
      size="sm"
      aria-hidden
      src={person.avatar}
      alt={person.name}
      fallback={<CanvasInitials name={person.name} />}
      className={cn("cn-canvas-person", className)}
      style={getPaletteVariables(person.color)}
    />
  )
}

// MARK: Comments

/** The time, kept right while it's on screen. */
function useNow() {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** A field that sends with Enter or its button. Shift+Enter adds a line. */
function CanvasCommentField({
  ref,
  value,
  label,
  onChange,
  onSend,
}: {
  ref?: React.Ref<HTMLTextAreaElement>
  value: string
  label: string
  onChange: (value: string) => void
  onSend: () => void
}) {
  const { labels } = useRoomContext()
  const isEmpty = value.trim() === ""
  const send = () => {
    if (!isEmpty) onSend()
  }
  return (
    <InputGroup className="cn-canvas-comment-field">
      <InputGroupTextarea
        ref={ref}
        rows={1}
        value={value}
        aria-label={label}
        placeholder={label}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (isImeComposing(event.nativeEvent)) return
          if (event.key !== "Enter" || event.shiftKey) return
          event.preventDefault()
          send()
        }}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          variant="default"
          aria-label={labels.send}
          disabled={isEmpty}
          onClick={send}
        >
          {ICONS.send}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}

const RoomContext = React.createContext<CanvasLiveState | null>(null)

function useRoomContext() {
  const room = React.useContext(RoomContext)
  if (!room) throw new CanvasContextError("CanvasComments")
  return room
}

function tellDeleted(labels: CanvasLiveLabels, undo: () => void) {
  toast.add({
    title: labels.deletedComment,
    actionProps: { children: labels.undo, onClick: undo },
  })
}

function CanvasThreadMessage({
  comment,
  message,
  now,
}: {
  comment: CanvasComment
  message: CanvasCommentMessage
  now: number
}) {
  const { labels, me, editMessage, deleteMessage } = useRoomContext()
  const [draft, setDraft] = React.useState<string | null>(null)
  const field = React.useRef<HTMLTextAreaElement>(null)
  const { id, author, text, createdAt, isEdited } = message
  const isMine = author.id === me.id
  return (
    <li
      data-slot="canvas-comment-message"
      className="cn-canvas-comment-message flex"
    >
      <CanvasFace person={author} />
      <div className="min-w-0 flex-1">
        <div className="cn-canvas-comment-head flex items-center">
          <span className="cn-canvas-comment-name truncate">{author.name}</span>
          <time
            dateTime={new Date(createdAt).toISOString()}
            title={new Date(createdAt).toLocaleString()}
            className="cn-canvas-comment-time shrink-0"
          >
            {formatCommentTime(createdAt, now, labels)}
            {isEdited && ` · ${labels.edited}`}
          </time>
          {/* It stays while its message is edited: a menu that's gone can't
              hand its focus on. */}
          {isMine && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={labels.more}
                    data-hidden={draft !== null || undefined}
                    className="cn-canvas-comment-more"
                  />
                }
              >
                {ICONS.more}
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                // Editing puts focus in the field it opens.
                finalFocus={() => field.current ?? true}
              >
                <DropdownMenuItem onClick={() => setDraft(text)}>
                  {labels.edit}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() =>
                    tellDeleted(labels, deleteMessage(comment.id, id))
                  }
                >
                  {labels.delete}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {draft === null ? (
          <p className="cn-canvas-comment-text">{text}</p>
        ) : (
          <form
            className="cn-canvas-comment-edit flex flex-col"
            onSubmit={(event) => {
              event.preventDefault()
              editMessage(comment.id, id, draft)
              setDraft(null)
            }}
          >
            <InputGroup>
              <InputGroupTextarea
                ref={field}
                autoFocus
                onFocus={({ currentTarget }) =>
                  currentTarget.setSelectionRange(draft.length, draft.length)
                }
                rows={1}
                value={draft}
                aria-label={labels.edit}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (isImeComposing(event.nativeEvent)) return
                  if (event.key === "Escape") {
                    // Only the edit closes, not the thread around it.
                    event.stopPropagation()
                    setDraft(null)
                  } else if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault()
                    event.currentTarget.form?.requestSubmit()
                  }
                }}
              />
            </InputGroup>
            <div className="cn-canvas-comment-edit-actions flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setDraft(null)}
              >
                {labels.cancel}
              </Button>
              <Button type="submit" size="sm" disabled={draft.trim() === ""}>
                {labels.save}
              </Button>
            </div>
          </form>
        )}
      </div>
    </li>
  )
}

/** A thread's messages with a field to answer, or only the field for a new one. */
function CanvasThread({
  comment,
  field,
  text,
  onTextChange,
  onSend,
  onClose,
}: {
  comment: CanvasComment | null
  field: React.Ref<HTMLTextAreaElement>
  text: string
  onTextChange: (text: string) => void
  onSend: () => void
  onClose: () => void
}) {
  const { labels, setResolved } = useRoomContext()
  const now = useNow()
  const list = React.useRef<HTMLOListElement>(null)
  const count = comment?.messages.length ?? 0
  // The latest is the one to read.
  React.useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [count])
  return (
    <>
      {comment && (
        <>
          <div className="cn-canvas-thread-head flex shrink-0 items-center">
            <span className="cn-canvas-thread-title min-w-0 flex-1 truncate">
              {comment.isResolved ? labels.resolved : labels.comment}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setResolved(comment.id, !comment.isResolved)
                if (!comment.isResolved) onClose()
              }}
            >
              {comment.isResolved ? ICONS.reopen : ICONS.resolve}
              {comment.isResolved ? labels.reopen : labels.resolve}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={labels.close}
              onClick={onClose}
            >
              {ICONS.close}
            </Button>
          </div>
          <ol
            ref={list}
            className="cn-canvas-thread-messages flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
          >
            {comment.messages.map((message) => (
              <CanvasThreadMessage
                key={message.id}
                comment={comment}
                message={message}
                now={now}
              />
            ))}
          </ol>
        </>
      )}
      <CanvasCommentField
        ref={field}
        value={text}
        label={comment ? labels.reply : labels.write}
        onChange={onTextChange}
        onSend={onSend}
      />
    </>
  )
}

/** A pin standing on its spot. The tail points at what it's about. */
function CanvasPin({
  ref,
  place,
  author,
  isOpen,
  isUnread = false,
  isResolved = false,
  label,
  onPress,
}: {
  ref: React.Ref<HTMLButtonElement>
  place: Pick<CanvasComment, "x" | "y" | "nodeId">
  author: CanvasCommentMessage["author"]
  isOpen: boolean
  isUnread?: boolean
  isResolved?: boolean
  label: string
  onPress: () => void
}) {
  const canvas = useCanvasContext("CanvasComments")
  const { getCommentPoint } = useRoomContext()
  // It goes with its node, frame by frame while that's dragged.
  const { x, y } = useCanvasValue(canvas, () => getCommentPoint(place))
  return (
    <div
      className="absolute top-0 left-0"
      style={{ translate: `${x}px ${y}px` }}
    >
      <button
        ref={ref}
        type="button"
        data-slot="canvas-pin"
        data-open={isOpen || undefined}
        data-unread={isUnread || undefined}
        data-resolved={isResolved || undefined}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={onPress}
        className="cn-canvas-pin nodrag nopan pointer-events-auto absolute bottom-0 left-0"
      >
        <CanvasFace person={author} />
      </button>
    </div>
  )
}

/** The key of the comment being written, beside the ids of the others. */
const NEW = ""

/**
 * Comments pinned to a canvas, each opening its thread, and the tool that adds
 * one (Shift+C), which also works while the canvas is view only. A pin follows
 * its node and stays where that was once it's deleted. Goes inside `<Canvas>`.
 */
function CanvasComments({
  showResolved = false,
}: {
  /** Keeps the pins of settled threads on the canvas. */
  showResolved?: boolean
}) {
  const { api } = useCanvasContext("CanvasComments")
  const room = useCanvasRoom()
  const {
    comments,
    unreadIds,
    openCommentId,
    newComment,
    me,
    labels,
    openComment,
    startComment,
    addComment,
    reply,
  } = room
  const isMobile = useIsMobile()
  const pins = React.useRef(new Map<string, HTMLButtonElement>())
  const field = React.useRef<HTMLTextAreaElement>(null)
  const sheet = React.useRef<HTMLDivElement>(null)
  /** The comment that was just sent. */
  const added = React.useRef<string | null>(null)
  // What's typed stays when a thread closes, until it's sent.
  const [drafts, setDrafts] = React.useState<ReadonlyMap<string, string>>(
    new Map()
  )
  const [leftAt, setLeftAt] = React.useState<typeof newComment>(null)

  React.useLayoutEffect(
    () =>
      api.registerKit(
        createCommentKit({
          icon: ICONS.comment,
          labels,
          onComment: startComment,
        })
      ),
    [api, labels, startComment]
  )

  const openId = newComment && newComment !== leftAt ? NEW : openCommentId
  // The last one stays while it closes.
  const [lastId, setLastId] = React.useState<string | null>(null)
  if (openId !== null && openId !== lastId) setLastId(openId)
  const shownId = openId ?? lastId
  const comment = comments.find(({ id }) => id === shownId) ?? null
  const text = drafts.get(shownId ?? NEW) ?? ""

  const setText = (id: string, next: string) =>
    setDrafts((known) => new Map(known).set(id, next))

  const close = () => {
    if (openId === NEW) {
      // Words that haven't been sent keep their place.
      if (text.trim()) setLeftAt(newComment)
      else startComment(null)
    } else openComment(null)
  }
  const send = () => {
    if (shownId === null) return
    setText(shownId, "")
    if (shownId !== NEW) {
      reply(shownId, text)
      return
    }
    if (newComment) added.current = addComment(newComment, text)
    startComment(null)
  }

  const attach = (id: string) => (pin: HTMLButtonElement | null) => {
    if (!pin) return
    pins.current.set(id, pin)
    return () => {
      pins.current.delete(id)
    }
  }
  const getPin = () => pins.current.get(shownId ?? NEW) ?? null
  // Focus goes back to the pin, to the one a new comment became, or to the
  // canvas when the pin went with its thread.
  const getFocusAfter = () => {
    const pin = pins.current.get(added.current ?? shownId ?? NEW)
    added.current = null
    if (pin) return pin
    const frame = api.getFrame()
    return frame instanceof HTMLElement ? frame : true
  }

  // The canvas moves up when the sheet would cover what the comment is on.
  React.useEffect(() => {
    if (!isMobile || openId === null) return
    const frame = requestAnimationFrame(() => {
      const pin = pins.current.get(openId)?.getBoundingClientRect()
      const height = sheet.current?.offsetHeight
      if (!pin || !height) return
      const hidden = pin.bottom + pin.height - (window.innerHeight - height)
      const viewport = api.getViewport()
      if (hidden > 0) api.setViewport({ ...viewport, y: viewport.y - hidden })
    })
    return () => cancelAnimationFrame(frame)
  }, [api, isMobile, openId])

  const thread = shownId !== null && (
    <CanvasThread
      comment={comment}
      field={field}
      text={text}
      onTextChange={(next) => setText(shownId, next)}
      onSend={send}
      onClose={close}
    />
  )
  const threadLabel =
    shownId === NEW || !comment ? labels.newComment : labels.comment

  return (
    <RoomContext value={room}>
      <CanvasFixedLayer>
        {comments.map(({ messages, isResolved, ...item }) => {
          const [first] = messages
          const isOpen = item.id === openId
          if (!first || (isResolved && !showResolved && !isOpen)) return null
          const isUnread = unreadIds.has(item.id)
          return (
            <CanvasPin
              key={item.id}
              ref={attach(item.id)}
              place={item}
              author={first.author}
              isOpen={isOpen}
              isUnread={isUnread}
              isResolved={isResolved}
              label={[
                labels.thread(first.author.name, first.text),
                messages.length > 1 && labels.replies(messages.length - 1),
                isUnread && labels.unread,
                isResolved && labels.resolved,
              ]
                .filter(Boolean)
                .join(", ")}
              onPress={() => openComment(isOpen ? null : item.id)}
            />
          )
        })}
        {newComment && (
          <CanvasPin
            ref={attach(NEW)}
            place={newComment}
            author={me}
            isOpen={openId === NEW}
            label={labels.newComment}
            onPress={() => {
              if (openId === NEW) close()
              else setLeftAt(null)
            }}
          />
        )}
      </CanvasFixedLayer>
      {isMobile ? (
        <Sheet
          open={openId !== null}
          onOpenChange={(next) => {
            if (!next) close()
          }}
        >
          <SheetContent
            ref={sheet}
            side="bottom"
            showCloseButton={false}
            aria-label={threadLabel}
            initialFocus={openId === NEW ? field : undefined}
            finalFocus={getFocusAfter}
            className="cn-canvas-thread-sheet"
          >
            {thread}
          </SheetContent>
        </Sheet>
      ) : (
        <Popover
          key={shownId}
          open={openId !== null}
          onOpenChange={(next, { event }) => {
            if (next) return
            // The pin closes it itself.
            const { target } = event
            if (target instanceof Node && getPin()?.contains(target)) return
            close()
          }}
        >
          <PopoverContent
            anchor={getPin}
            side="right"
            align="start"
            sideOffset={8}
            aria-label={threadLabel}
            initialFocus={field}
            finalFocus={getFocusAfter}
            className="cn-canvas-thread-popover"
          >
            {thread}
          </PopoverContent>
        </Popover>
      )}
    </RoomContext>
  )
}

// MARK: The list

/**
 * Every thread, open ones first, for a panel beside the canvas. Press one to
 * go to its pin.
 */
function CanvasCommentList({
  controller,
  className,
  ...props
}: Omit<React.ComponentProps<"ul">, "children"> & CanvasPartProps) {
  const { comments, unreadIds, openCommentId, labels, showComment } =
    useCanvasRoom(controller)
  const now = useNow()
  if (comments.length === 0)
    return (
      <div
        data-slot="canvas-comment-list"
        className={cn("cn-canvas-comment-empty", className)}
      >
        <p className="cn-canvas-comment-name">{labels.noComments}</p>
        <p className="cn-canvas-comment-note">{labels.noCommentsNote}</p>
      </div>
    )
  const ordered = [
    ...comments.filter(({ isResolved }) => !isResolved),
    ...comments.filter(({ isResolved }) => isResolved),
  ]
  return (
    <ul
      data-slot="canvas-comment-list"
      aria-label={labels.comments}
      className={cn("cn-canvas-comment-list flex flex-col", className)}
      {...props}
    >
      {ordered.map(({ id, messages, isResolved }) => {
        const [first] = messages
        if (!first) return null
        const notes = [
          messages.length > 1 && labels.replies(messages.length - 1),
          isResolved && labels.resolved,
        ].filter(Boolean)
        return (
          <li key={id}>
            <button
              type="button"
              data-slot="canvas-comment-row"
              data-resolved={isResolved || undefined}
              aria-current={id === openCommentId || undefined}
              onClick={() => showComment(id)}
              className="cn-canvas-comment-row flex w-full text-start"
            >
              <CanvasFace person={first.author} />
              <span className="min-w-0 flex-1">
                <span className="cn-canvas-comment-head flex items-center">
                  <span className="cn-canvas-comment-name truncate">
                    {first.author.name}
                  </span>
                  <span className="cn-canvas-comment-time shrink-0">
                    {formatCommentTime(first.createdAt, now, labels)}
                  </span>
                  {unreadIds.has(id) && (
                    <span className="cn-canvas-comment-unread ms-auto shrink-0">
                      <span className="sr-only">{labels.unread}</span>
                    </span>
                  )}
                </span>
                <span className="cn-canvas-comment-text line-clamp-2">
                  {first.text}
                </span>
                {notes.length > 0 && (
                  <span className="cn-canvas-comment-note block">
                    {notes.join(" · ")}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export {
  CanvasCommentList,
  CanvasComments,
  CanvasLive,
  CanvasPeople,
  createCanvasRoom,
  useCanvasLive,
  useCanvasRoom,
}
export type {
  CanvasComment,
  CanvasCommentMessage,
  CanvasLiveMessage,
  CanvasLivePort,
  CanvasPeer,
  CanvasPerson,
  CanvasRoom,
  CanvasRoomActions,
  CanvasRoomOptions,
  CanvasRoomState,
  CanvasRoomStatus,
} from "@/registry/bases/__base__/lib/canvas-live-model"
export type { CanvasLiveLabels } from "@/registry/bases/__base__/lib/canvas-live-kit"
