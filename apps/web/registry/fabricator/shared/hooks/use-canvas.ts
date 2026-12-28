"use client"

// The Canvas's controller as React holds it. The controller is a plain store
// (`lib/canvas-controller`) that React web and React Native share: this makes
// one, keeps it on the app's latest props, and reads it a field at a time, so
// a page can hold a canvas and stay still while someone drags on it.
import * as React from "react"

import {
  type CanvasClipboard,
  parseCanvasClipboard,
  serializeCanvasClipboard,
} from "@/registry/bases/__base__/lib/canvas-clipboard"
import {
  type CanvasAnnouncement,
  type CanvasApi,
  type CanvasClipboardPort,
  type CanvasController,
  type CanvasControllerHandle,
  type CanvasControllerOptions,
  type CanvasDeleteEvent,
  type CanvasEngine,
  type CanvasNotice,
  type CanvasSelection,
  createCanvasController,
  getControllerHandle,
} from "@/registry/bases/__base__/lib/canvas-controller"
import {
  applyCanvasEdgeChanges,
  applyCanvasNodeChanges,
  type CanvasData,
  type CanvasEdge,
  type CanvasEdgeChange,
  type CanvasNode,
  type CanvasNodeChange,
} from "@/registry/bases/__base__/lib/canvas-model"
import { useTracked } from "@/registry/bases/__base__/lib/tracked-store"

type UseCanvasControllerOptions<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
> = CanvasControllerOptions<TNode, TEdgeData>

/** A port on the browser's clipboard that hands its parsed text to `parse`. */
function createCanvasClipboardPort<
  TNode extends CanvasNode,
  TEdge extends CanvasEdge,
>(
  parse: (clipboard: CanvasClipboard) => CanvasClipboard<TNode, TEdge> | null
): CanvasClipboardPort<TNode, TEdge> {
  return {
    read: async () => {
      const text = await navigator.clipboard.readText()
      const clipboard = parseCanvasClipboard(text)
      return clipboard ? parse(clipboard) : null
    },
    write: (clipboard) =>
      navigator.clipboard.writeText(serializeCanvasClipboard(clipboard)),
  }
}

/**
 * A canvas's graph, selection, history and every method, for a page that
 * holds one: pass it to `<Canvas controller>` and to any part, wherever that
 * part sits. The component renders again only when a field it has read
 * changes, so one that only passes it on stays still.
 */
function useCanvasController<
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
>(
  options: UseCanvasControllerOptions<TNode, TEdgeData> = {}
): CanvasController<TNode, TEdgeData> {
  const [handle] = React.useState(() => createCanvasController(options))
  React.useLayoutEffect(() => {
    handle.setOptions(options)
  })
  return useTracked(handle.store)
}

class CanvasControllerError extends Error {
  constructor() {
    super("A Canvas's `controller` has to come from useCanvasController.")
    this.name = "CanvasControllerError"
  }
}

type CanvasHost = { handle: CanvasControllerHandle; isOwn: boolean }

function createHost(
  controller: CanvasController | undefined,
  options: CanvasControllerOptions
): CanvasHost {
  if (!controller)
    return { handle: createCanvasController(options), isOwn: true }
  const handle = getControllerHandle(controller.api)
  if (!handle) throw new CanvasControllerError()
  // The first page has to be right, a server's too. Once something reads it,
  // it hears of them after the render instead.
  if (!handle.isRead()) handle.setHostOptions(options)
  return { handle, isOwn: false }
}

/**
 * The controller a `<Canvas>` draws: the one it's given, along with what the
 * canvas's own props add while it's there, or one made from those props.
 */
function useCanvasHost(
  controller: CanvasController | undefined,
  options: CanvasControllerOptions
): CanvasControllerHandle {
  const [host, setHost] = React.useState(() => createHost(controller, options))
  let current = host
  const isSame = controller ? controller.api === host.handle.api : host.isOwn
  if (!isSame) {
    current = createHost(controller, options)
    setHost(current)
  }
  const { handle, isOwn } = current
  React.useLayoutEffect(() => {
    if (isOwn) handle.setOptions(options)
    else handle.setHostOptions(options)
  })
  React.useLayoutEffect(() => {
    if (!isOwn) return () => handle.setHostOptions({})
  }, [handle, isOwn])
  return handle
}

function isSameValue(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null ||
    Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)
  )
    return false
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype)
    return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.is(Reflect.get(a, key), Reflect.get(b, key)))
  )
}

/**
 * One thing worked out from a canvas, such as how many nodes have a problem.
 * The component renders again only when the answer changes; a list or an
 * object with the same contents counts as the same answer.
 */
function useCanvasValue<
  TValue,
  TNode extends CanvasNode = CanvasNode,
  TEdgeData extends CanvasData = CanvasData,
>(
  controller: Pick<CanvasController<TNode, TEdgeData>, "store">,
  select: (canvas: CanvasController<TNode, TEdgeData>) => TValue
): TValue {
  const { store } = controller
  const last = React.useRef<{ value: TValue } | null>(null)
  const getSnapshot = () => {
    const value = select(store.get())
    if (last.current && isSameValue(last.current.value, value))
      return last.current.value
    last.current = { value }
    return value
  }
  return React.useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot)
}

/** Keeps a node in view while the text typed into it makes it grow. */
function useTypingInView(controller: Pick<CanvasController, "api" | "store">) {
  const { api } = controller
  const typed = useCanvasValue(controller, ({ editing }) => {
    const box = editing && api.getNodeBounds(editing.nodeId)
    return box
      ? { id: editing.nodeId, width: box.width, height: box.height }
      : null
  })
  const last = React.useRef(typed)
  React.useEffect(() => {
    const before = last.current
    last.current = typed
    // Opening a text moves nothing: it was in view to be opened.
    if (!typed || typed.id !== before?.id || typed === before) return
    if (typed.width > before.width || typed.height > before.height)
      api.revealNode(typed.id)
  }, [api, typed])
}

/**
 * The graph held in state, for apps that own it: React Flow's
 * `useNodesState` and `useEdgesState` in one.
 */
function useCanvasState<
  TNode extends CanvasNode = CanvasNode,
  TEdge extends CanvasEdge = CanvasEdge,
>(initialNodes: TNode[], initialEdges: TEdge[]) {
  const [nodes, setNodes] = React.useState(initialNodes)
  const [edges, setEdges] = React.useState(initialEdges)
  const onNodesChange = React.useCallback(
    (changes: CanvasNodeChange<TNode>[]) =>
      setNodes((current) => applyCanvasNodeChanges(current, changes)),
    []
  )
  const onEdgesChange = React.useCallback(
    (changes: CanvasEdgeChange<TEdge>[]) =>
      setEdges((current) => applyCanvasEdgeChanges(current, changes)),
    []
  )
  return { nodes, setNodes, onNodesChange, edges, setEdges, onEdgesChange }
}

export {
  createCanvasClipboardPort,
  useCanvasController,
  useCanvasHost,
  useCanvasState,
  useCanvasValue,
  useTypingInView,
  type CanvasAnnouncement,
  type CanvasApi,
  type CanvasClipboardPort,
  type CanvasController,
  type CanvasDeleteEvent,
  type CanvasEngine,
  type CanvasNotice,
  type CanvasSelection,
  type UseCanvasControllerOptions,
}
