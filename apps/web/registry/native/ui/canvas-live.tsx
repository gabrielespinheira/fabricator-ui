// Several people on one Canvas: where their finger or pointer is and what
// they've selected, who's here, and comments pinned to nodes or to a spot.
// Your app brings the port the messages travel through; there's no server in
// here.
//
// Who wins when two people change the same thing, joining and coming back
// after a lost connection are in lib/canvas-live-model.ts, shared with the
// website.
import * as React from "react"
import {
  ArrowUpIcon,
  CheckIcon,
  EllipsisIcon,
  MessageCircleIcon,
  RotateCcwIcon,
  WifiOffIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import {
  Keyboard,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Svg, { Path } from "react-native-svg"

import { useCanvasValue } from "@/registry/fabricator/shared/hooks/use-canvas"
import {
  type CanvasApi,
  type CanvasController,
} from "@/registry/fabricator/shared/lib/canvas-controller"
import {
  type CanvasLiveLabels,
  createCommentKit,
  formatCommentTime,
} from "@/registry/fabricator/shared/lib/canvas-live-kit"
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
} from "@/registry/fabricator/shared/lib/canvas-live-model"
import {
  type CanvasPosition,
  type CanvasSize,
} from "@/registry/fabricator/shared/lib/canvas-model"
import { screenToCanvas } from "@/registry/fabricator/shared/lib/canvas-viewport"
import { useTracked } from "@/registry/fabricator/shared/lib/tracked-store"
import { useIsMobile } from "@/registry/native/hooks/use-mobile"
import { useClassColor, useNameColor } from "@/registry/native/lib/canvas-color"
import { useCanvasSurface } from "@/registry/native/lib/canvas-surface"
import { getPinShift } from "@/registry/native/lib/canvas-touch-model"
import { useMotion } from "@/registry/native/lib/motion"
import { usePaletteMark } from "@/registry/native/lib/palette-color"
import {
  Avatar,
  AvatarGroup,
  AvatarGroupCount,
} from "@/registry/native/ui/avatar"
import { Button } from "@/registry/native/ui/button"
import { CanvasLayer } from "@/registry/native/ui/canvas"
import {
  CanvasContextError,
  useCanvasContext,
} from "@/registry/native/ui/canvas-context"
import { type CanvasPartProps } from "@/registry/native/ui/canvas-panels"
import { useIsMoving } from "@/registry/native/ui/canvas-tools"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/registry/native/ui/input-group"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Sheet, SheetContent } from "@/registry/native/ui/sheet"
import { Text } from "@/registry/native/ui/text"
import { toast } from "@/registry/native/ui/toast"

const ICONS = {
  comment: <MessageCircleIcon />,
  send: <ArrowUpIcon />,
  resolve: <CheckIcon />,
  reopen: <RotateCcwIcon />,
  close: <XIcon />,
  more: <EllipsisIcon />,
  offline: <WifiOffIcon />,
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

const FROM_THE_SPOT = { transformOrigin: "left top" } as const

/** Tells the room where the finger is while it moves or draws something. */
function useFingerReport(setCursor: CanvasRoomActions["setCursor"]) {
  const surface = useCanvasSurface("CanvasLive")
  const { finger, x, y, zoom } = surface
  const isMoving = useIsMoving(surface)
  const isPointing = useSharedValue(false)
  React.useEffect(() => {
    isPointing.set(isMoving)
    // A finger that's lifted points nowhere.
    if (isMoving) return () => setCursor(null)
  }, [isMoving, isPointing, setCursor])
  useAnimatedReaction(
    () =>
      isPointing.get()
        ? screenToCanvas(finger.get(), {
            x: x.get(),
            y: y.get(),
            zoom: zoom.get(),
          })
        : null,
    (point) => {
      if (point) runOnJS(setCursor)(point)
    }
  )
}

const canvasCursorRimVariants = cva("cn-canvas-cursor-rim")

/** One person's pointer, with their name on it. */
function CanvasCursor({ peer, api }: { peer: CanvasPeer; api: CanvasApi }) {
  const { cursors } = findRoom("CanvasLive", api)
  const getPoint = () => cursors.get().get(peer.clientId) ?? null
  const point = React.useSyncExternalStore(
    cursors.subscribe,
    getPoint,
    getPoint
  )
  return point && <CanvasCursorMark peer={peer} point={point} />
}

function CanvasCursorMark({
  peer,
  point: { x, y },
}: {
  peer: CanvasPeer
  point: CanvasPosition
}) {
  const { zoom } = useCanvasSurface("CanvasLive")
  const { enterMs, moveEasing } = useMotion("feedback")
  const rim = useClassColor(canvasCursorRimVariants(), "#fff")
  const color = usePaletteMark()(peer.color)
  const tag = useNameColor(peer.color)
  const left = useSharedValue(x)
  const top = useSharedValue(y)
  // Messages come some twenty times a second; the way between two of them is
  // drawn here.
  React.useEffect(() => {
    const timing = { duration: enterMs, easing: moveEasing }
    left.set(enterMs > 0 ? withTiming(x, timing) : x)
    top.set(enterMs > 0 ? withTiming(y, timing) : y)
  }, [enterMs, left, moveEasing, top, x, y])
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: left.get() },
      { translateY: top.get() },
      { scale: 1 / zoom.get() },
    ],
  }))
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      data-slot="canvas-cursor"
      className="cn-canvas-cursor absolute top-0 left-0 flex-row"
      style={[FROM_THE_SPOT, style]}
    >
      <Svg width={24} height={24} viewBox="0 0 16 16">
        <Path
          d="M1.5 1.5 L14 6.6 L8.4 8.4 L6.6 14 Z"
          fill={color}
          stroke={rim}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </Svg>
      <View
        className="cn-canvas-cursor-name"
        style={{ backgroundColor: tag.background }}
      >
        <Text
          numberOfLines={1}
          className="cn-canvas-cursor-name-text"
          style={{ color: tag.text }}
        >
          {peer.name}
        </Text>
      </View>
    </Animated.View>
  )
}

/**
 * Shows the others on a canvas: their pointers, moving as they do. What they
 * select gets a ring in their colour by itself. Goes inside `<Canvas>`.
 */
function CanvasLive() {
  const { api } = useCanvasContext("CanvasLive")
  const { people, setCursor } = useCanvasRoom()
  useFingerReport(setCursor)
  return (
    <CanvasLayer>
      {people.map((peer) => (
        <CanvasCursor key={peer.clientId} peer={peer} api={api} />
      ))}
    </CanvasLayer>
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
}: Omit<React.ComponentProps<typeof View>, "children"> &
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
    <View
      data-slot="canvas-people"
      role="group"
      accessibilityLabel={labels.people}
      className={cn(
        "cn-canvas-people shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {status === "offline" ? (
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="cn-canvas-people-offline"
              />
            }
          >
            {ICONS.offline}
            <Text accessibilityLiveRegion="polite">{labels.offline}</Text>
          </PopoverTrigger>
          <PopoverContent align="end" className="cn-canvas-people-note">
            <Text>{labels.offlineNote}</Text>
          </PopoverContent>
        </Popover>
      ) : (
        persons.length > 0 && (
          <AvatarGroup>
            {shown.map((peer) => (
              <Pressable
                key={peer.id}
                accessibilityRole="button"
                accessibilityLabel={labels.goTo(peer.name)}
                hitSlop={4}
                onPress={() => goTo(peer.clientId)}
              >
                <CanvasFace person={peer} size="default" />
              </Pressable>
            ))}
            {rest.length > 0 && (
              <Popover key="rest" open={isOpen} onOpenChange={setOpen}>
                <PopoverTrigger
                  accessibilityLabel={labels.others(rest.length)}
                  render={<Pressable />}
                >
                  <AvatarGroupCount>+{rest.length}</AvatarGroupCount>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  accessibilityLabel={labels.people}
                  className="cn-canvas-people-popover"
                >
                  {rest.map((peer) => (
                    <Pressable
                      key={peer.id}
                      accessibilityRole="button"
                      accessibilityLabel={labels.goTo(peer.name)}
                      className="cn-canvas-people-row flex-row items-center"
                      onPress={() => {
                        setOpen(false)
                        goTo(peer.clientId)
                      }}
                    >
                      <CanvasFace person={peer} />
                      <Text numberOfLines={1} className="min-w-0 flex-1">
                        {peer.name}
                      </Text>
                    </Pressable>
                  ))}
                </PopoverContent>
              </Popover>
            )}
          </AvatarGroup>
        )
      )}
    </View>
  )
}

/**
 * Someone's picture or initials, with a rim in the colour of their pointer.
 * It stands beside their name, so it says nothing of its own.
 */
function CanvasFace({
  person,
  size = "sm",
  className,
}: {
  person: CanvasCommentMessage["author"]
  size?: "sm" | "default"
  className?: string
}) {
  const color = usePaletteMark()(person.color)
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={className}
    >
      <Avatar size={size} src={person.avatar} alt={person.name} />
      <View
        pointerEvents="none"
        className="cn-canvas-person-rim absolute inset-0"
        style={{ borderColor: color }}
      />
    </View>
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

/** A field that sends with its button. */
function CanvasCommentField({
  value,
  label,
  hasFocus,
  onChange,
  onSend,
}: {
  value: string
  label: string
  /** Opens with the keyboard up, for a new comment. */
  hasFocus: boolean
  onChange: (value: string) => void
  onSend: () => void
}) {
  const { labels } = useRoomContext()
  const isEmpty = value.trim() === ""
  return (
    <InputGroup className="shrink-0">
      <InputGroupTextarea
        autoFocus={hasFocus}
        value={value}
        accessibilityLabel={label}
        placeholder={label}
        onChangeText={onChange}
        className="cn-canvas-comment-input"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-sm"
          variant="default"
          accessibilityLabel={labels.send}
          disabled={isEmpty}
          onPress={onSend}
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
    actionProps: { children: labels.undo, onPress: undo },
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
  const { id, author, text, createdAt, isEdited } = message
  const isMine = author.id === me.id
  return (
    <View
      data-slot="canvas-comment-message"
      className="cn-canvas-comment-message flex-row"
    >
      <CanvasFace person={author} className="self-start" />
      <View className="min-w-0 flex-1">
        <View className="cn-canvas-comment-head flex-row items-center">
          <Text numberOfLines={1} className="cn-canvas-comment-name shrink">
            {author.name}
          </Text>
          <Text className="cn-canvas-comment-time flex-1">
            {formatCommentTime(createdAt, now, labels)}
            {isEdited ? ` · ${labels.edited}` : ""}
          </Text>
          {isMine && draft === null && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    accessibilityLabel={labels.more}
                  />
                }
              >
                {ICONS.more}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onPress={() => setDraft(text)}>
                  {labels.edit}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onPress={() =>
                    tellDeleted(labels, deleteMessage(comment.id, id))
                  }
                >
                  {labels.delete}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </View>
        {draft === null ? (
          <Text className="cn-canvas-comment-text">{text}</Text>
        ) : (
          <View className="cn-canvas-comment-edit">
            <InputGroup>
              <InputGroupTextarea
                autoFocus
                value={draft}
                accessibilityLabel={labels.edit}
                onChangeText={setDraft}
                className="cn-canvas-comment-input"
              />
            </InputGroup>
            <View className="cn-canvas-comment-edit-actions flex-row justify-end">
              <Button variant="ghost" size="sm" onPress={() => setDraft(null)}>
                {labels.cancel}
              </Button>
              <Button
                size="sm"
                disabled={draft.trim() === ""}
                onPress={() => {
                  editMessage(comment.id, id, draft)
                  setDraft(null)
                }}
              >
                {labels.save}
              </Button>
            </View>
          </View>
        )}
      </View>
    </View>
  )
}

/** A thread's messages with a field to answer, or only the field for a new one. */
function CanvasThread({
  comment,
  text,
  onTextChange,
  onSend,
  onClose,
}: {
  comment: CanvasComment | null
  text: string
  onTextChange: (text: string) => void
  onSend: () => void
  onClose: () => void
}) {
  const { labels, setResolved } = useRoomContext()
  const now = useNow()
  const list = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  return (
    <>
      {comment && (
        <>
          <View className="cn-canvas-thread-head shrink-0 flex-row items-center">
            <Text numberOfLines={1} className="cn-canvas-thread-title flex-1">
              {comment.isResolved ? labels.resolved : labels.comment}
            </Text>
            <Button
              variant="ghost"
              size="sm"
              onPress={() => {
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
              accessibilityLabel={labels.close}
              onPress={onClose}
            >
              {ICONS.close}
            </Button>
          </View>
          <ScrollView
            ref={list}
            keyboardShouldPersistTaps="handled"
            className="shrink grow-0"
            // The latest is the one to read.
            onContentSizeChange={() =>
              list.current?.scrollToEnd({ animated: false })
            }
          >
            <View className="cn-canvas-thread-messages">
              {comment.messages.map((message) => (
                <CanvasThreadMessage
                  key={message.id}
                  comment={comment}
                  message={message}
                  now={now}
                />
              ))}
            </View>
          </ScrollView>
        </>
      )}
      <CanvasCommentField
        value={text}
        label={comment ? labels.reply : labels.write}
        hasFocus={!comment}
        onChange={onTextChange}
        onSend={onSend}
      />
    </>
  )
}

type CommentPlace = Pick<CanvasComment, "x" | "y" | "nodeId">

/** A pin standing on its spot. The tail points at what it's about. */
function CanvasPin({
  place,
  author,
  isOpen,
  isUnread = false,
  isResolved = false,
  label,
  onPress,
}: {
  place: CommentPlace
  author: CanvasCommentMessage["author"]
  isOpen: boolean
  isUnread?: boolean
  isResolved?: boolean
  label: string
  onPress: () => void
}) {
  const canvas = useCanvasContext("CanvasComments")
  const { zoom, getPlace } = useCanvasSurface("CanvasComments")
  const { getCommentPoint } = useRoomContext()
  const { nodeId } = place
  const spot = useCanvasValue(canvas, () => getCommentPoint(place))
  const hasNode = useCanvasValue(
    canvas,
    () => nodeId !== undefined && canvas.api.getNode(nodeId) !== undefined
  )
  // It goes with its node, which a finger drags without telling React.
  const node =
    hasNode && nodeId !== undefined
      ? getPlace(nodeId, { x: spot.x - place.x, y: spot.y - place.y })
      : null
  const offset = node ? { x: place.x, y: place.y } : spot
  const style = useAnimatedStyle(() => {
    const at = node?.get() ?? { x: 0, y: 0 }
    return {
      transform: [
        { translateX: at.x + offset.x },
        { translateY: at.y + offset.y },
        { scale: 1 / zoom.get() },
      ],
    }
  })
  return (
    <Animated.View
      pointerEvents="box-none"
      className="absolute top-0 left-0"
      style={[FROM_THE_SPOT, style]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: isOpen }}
        hitSlop={6}
        onPress={onPress}
        data-slot="canvas-pin"
        data-open={isOpen}
        data-resolved={isResolved}
        className="cn-canvas-pin absolute bottom-0 left-0"
      >
        <CanvasFace person={author} />
        {isUnread && <View className="cn-canvas-pin-unread absolute" />}
      </Pressable>
    </Animated.View>
  )
}

/** The key of the comment being written, beside the ids of the others. */
const NEW = ""

/** How much of a phone's screen a thread may take before it scrolls. */
const SHEET_SHARE = 0.6
/** Room between a pin and the sheet about it, and a pin's own height. */
const PIN_ROOM = 24
const PIN_SIZE = 40

/** How much of the screen's foot the keyboard has. */
function useKeyboardHeight() {
  const [height, setHeight] = React.useState(0)
  React.useEffect(() => {
    const stops = [
      Keyboard.addListener("keyboardDidShow", ({ endCoordinates }) =>
        setHeight(endCoordinates.height)
      ),
      Keyboard.addListener("keyboardDidHide", () => setHeight(0)),
    ]
    return () => {
      for (const stop of stops) stop.remove()
    }
  }, [])
  return height
}

/** Moves the view when the sheet covers the pin it's about. */
function usePinInView(
  api: CanvasApi,
  place: CommentPlace | null,
  sheet: CanvasSize,
  isMobile: boolean
) {
  const { getCommentPoint } = findRoom("CanvasComments", api)
  const window = useWindowDimensions()
  const { bottom } = useSafeAreaInsets()
  const keyboard = useKeyboardHeight()
  const latest = React.useRef(place)
  React.useLayoutEffect(() => {
    latest.current = place
  })
  const isOpen = place !== null
  React.useEffect(() => {
    const at = latest.current
    if (!isOpen || !at || sheet.height === 0) return
    const frame = api.getFrame() as React.ComponentRef<typeof View> | null
    frame?.measure((_x, _y, _width, _height, pageX, pageY) => {
      const point = api.canvasToScreen(getCommentPoint(at))
      const viewport = api.getViewport()
      // How far the pin is past the sheet's near edge.
      const past = isMobile
        ? pageY + point.y - (window.height - keyboard - bottom - sheet.height)
        : pageX + point.x + PIN_SIZE - (window.width - sheet.width)
      const way = isMobile ? "y" : "x"
      const by = getPinShift(past + PIN_ROOM, point[way] - PIN_SIZE)
      if (by === 0) return
      api.setViewport(
        { ...viewport, [way]: viewport[way] - by },
        { animate: true }
      )
    })
  }, [
    api,
    bottom,
    getCommentPoint,
    isMobile,
    isOpen,
    keyboard,
    sheet.height,
    sheet.width,
    window.height,
    window.width,
  ])
}

/**
 * Comments pinned to a canvas, each opening its thread in a sheet, and the
 * tool that adds one, which also works while the canvas is view only. A pin
 * follows its node and stays where that was once it's deleted. Goes inside
 * `<Canvas>`.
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
  const { height } = useWindowDimensions()
  const [sheet, setSheet] = React.useState<CanvasSize>({ width: 0, height: 0 })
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

  usePinInView(
    api,
    openId === null ? null : openId === NEW ? newComment : comment,
    sheet,
    isMobile
  )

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
    if (newComment) addComment(newComment, text)
    startComment(null)
  }

  return (
    <RoomContext value={room}>
      <CanvasLayer>
        {comments.map(({ messages, isResolved, ...item }) => {
          const [first] = messages
          const isOpen = item.id === openId
          if (!first || (isResolved && !showResolved && !isOpen)) return null
          const isUnread = unreadIds.has(item.id)
          return (
            <CanvasPin
              key={item.id}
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
      </CanvasLayer>
      {/* On a tablet it stands beside the canvas: over the pin, the keyboard
          would cover it. */}
      <Sheet
        open={openId !== null}
        onOpenChange={(next) => {
          if (!next) close()
        }}
      >
        <SheetContent
          side={isMobile ? "bottom" : "right"}
          overlayMode="none"
          showCloseButton={false}
          accessibilityLabel={
            shownId === NEW || !comment ? labels.newComment : labels.comment
          }
          className="cn-canvas-thread-sheet"
          style={isMobile ? { maxHeight: height * SHEET_SHARE } : undefined}
        >
          {/* A sheet is drawn by its host, out of reach of the room's context. */}
          <RoomContext value={room}>
            <View
              className="cn-canvas-thread shrink"
              onLayout={({ nativeEvent: { layout } }: LayoutChangeEvent) =>
                setSheet({ width: layout.width, height: layout.height })
              }
            >
              {shownId !== null && (
                <CanvasThread
                  key={shownId}
                  comment={comment}
                  text={text}
                  onTextChange={(next) => setText(shownId, next)}
                  onSend={send}
                  onClose={close}
                />
              )}
            </View>
          </RoomContext>
        </SheetContent>
      </Sheet>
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
}: Omit<React.ComponentProps<typeof View>, "children"> & CanvasPartProps) {
  const { comments, unreadIds, openCommentId, labels, showComment } =
    useCanvasRoom(controller)
  const now = useNow()
  if (comments.length === 0)
    return (
      <View
        data-slot="canvas-comment-list"
        className={cn("cn-canvas-comment-empty", className)}
        {...props}
      >
        <Text className="cn-canvas-comment-name">{labels.noComments}</Text>
        <Text className="cn-canvas-comment-note">{labels.noCommentsNote}</Text>
      </View>
    )
  const ordered = [
    ...comments.filter(({ isResolved }) => !isResolved),
    ...comments.filter(({ isResolved }) => isResolved),
  ]
  return (
    <View
      role="list"
      data-slot="canvas-comment-list"
      accessibilityLabel={labels.comments}
      className={cn("cn-canvas-comment-list", className)}
      {...props}
    >
      {ordered.map(({ id, messages, isResolved }) => {
        const [first] = messages
        if (!first) return null
        const isUnread = unreadIds.has(id)
        const notes = [
          messages.length > 1 && labels.replies(messages.length - 1),
          isResolved && labels.resolved,
        ].filter(Boolean)
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={[
              labels.thread(first.author.name, first.text),
              ...notes,
              isUnread && labels.unread,
            ]
              .filter(Boolean)
              .join(", ")}
            accessibilityState={{ selected: id === openCommentId }}
            data-slot="canvas-comment-row"
            data-current={id === openCommentId}
            onPress={() => showComment(id)}
            className="cn-canvas-comment-row flex-row"
          >
            <CanvasFace person={first.author} className="self-start" />
            <View className="min-w-0 flex-1">
              <View className="cn-canvas-comment-head flex-row items-center">
                <Text
                  numberOfLines={1}
                  className="cn-canvas-comment-name shrink"
                >
                  {first.author.name}
                </Text>
                <Text className="cn-canvas-comment-time flex-1">
                  {formatCommentTime(first.createdAt, now, labels)}
                </Text>
                {isUnread && (
                  <View className="cn-canvas-comment-unread shrink-0" />
                )}
              </View>
              <Text
                numberOfLines={2}
                data-resolved={isResolved}
                className="cn-canvas-comment-text"
              >
                {first.text}
              </Text>
              {notes.length > 0 && (
                <Text className="cn-canvas-comment-note">
                  {notes.join(" · ")}
                </Text>
              )}
            </View>
          </Pressable>
        )
      })}
    </View>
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
} from "@/registry/fabricator/shared/lib/canvas-live-model"
export type { CanvasLiveLabels } from "@/registry/fabricator/shared/lib/canvas-live-kit"
