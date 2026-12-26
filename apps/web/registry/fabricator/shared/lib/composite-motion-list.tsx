"use client"

import * as React from "react"

import { Changes } from "@/registry/bases/__base__/lib/composite-motion-change"
import {
  Presence,
  type Ways,
} from "@/registry/bases/__base__/lib/composite-motion-presence"
import { followList } from "@/registry/bases/__base__/lib/composite-rearrange"

// A long list is in before anyone waits for the end of it.
const MAX_STAGGERED = 12

type Item = {
  key: string
  /** Milliseconds before its entry, or nothing for one that is just there. */
  wait?: number
}
type Nodes = ReadonlyMap<string, React.ReactNode>

function getNodes(children: React.ReactNode): Nodes {
  return new Map(
    React.Children.toArray(children).map((child, index) => [
      (React.isValidElement(child) && child.key) || "." + index,
      child,
    ])
  )
}

/** Whether the list shows what the app has, in its order. */
function isCurrent(items: readonly Item[], nodes: Nodes, isKept: boolean) {
  const keys = nodes.keys()
  for (const { key } of items)
    if (nodes.has(key) ? keys.next().value !== key : !isKept) return false
  return keys.next().done === true
}

/** What the app has now. What it dropped stays after what it came after. */
function arrange(
  items: readonly Item[],
  nodes: Nodes,
  isKept: boolean,
  getWait: (turn: number) => number | undefined
) {
  const known = new Map(items.map((item) => [item.key, item]))
  const dropped = new Map<string, Item[]>()
  let last = ""
  for (const item of isKept ? items : []) {
    if (nodes.has(item.key)) last = item.key
    else if (dropped.has(last)) dropped.get(last)?.push(item)
    else dropped.set(last, [item])
  }
  let turn = 0
  return [
    ...(dropped.get("") ?? []),
    ...[...nodes.keys()].flatMap((key): Item[] => [
      known.get(key) ?? { key, wait: getWait(turn++) },
      ...(dropped.get(key) ?? []),
    ]),
  ]
}

/**
 * Gives each child an entry and an exit of its own. One that the app drops is
 * kept until it is out.
 */
export function List({
  list,
  enter,
  exit,
  delay,
  stagger,
  isAnimated,
  children,
}: Ways & {
  list: React.RefObject<HTMLElement | null>
  delay: number
  stagger?: number
  isAnimated: boolean
  children: React.ReactNode
}) {
  const isKept = isAnimated && exit !== undefined
  const nodes = getNodes(children)
  function getWait(turn: number) {
    return delay + Math.min(turn, MAX_STAGGERED) * (stagger ?? 0)
  }
  const [items, setItems] = React.useState(() =>
    // The first ones are just there, unless they are to be revealed.
    arrange([], nodes, false, stagger === undefined ? () => undefined : getWait)
  )
  if (!isCurrent(items, nodes, isKept))
    setItems(arrange(items, nodes, isKept, getWait))

  const shown = React.useRef(nodes)
  React.useLayoutEffect(() => {
    // What the app drops leaves as it was.
    shown.current = new Map(
      items.map(({ key }) => [key, nodes.get(key) ?? shown.current.get(key)])
    )
  })

  const gone = React.useRef(new Set<string>())
  const onGone = React.useCallback((key: string) => {
    gone.current.add(key)
    if (gone.current.size > 1) return
    // Those that are out together go together.
    queueMicrotask(() => {
      const keys = gone.current
      gone.current = new Set()
      setItems((current) => current.filter((item) => !keys.has(item.key)))
    })
  }, [])

  return (
    <Changes
      // What is on its way out has no place to lose.
      of={[...nodes.keys()].join("\n")}
      follow={() => {
        if (!isAnimated || !list.current) return
        const isDropped = [...shown.current.keys()].map(
          (key) => isKept && !nodes.has(key)
        )
        return followList(
          list.current,
          () => [...(list.current?.children ?? [])] as HTMLElement[],
          { isDropped, isOpening: enter === "expand" }
        )
      }}
    >
      {items.map(({ key, wait }) => (
        <Presence
          key={key}
          itemKey={key}
          onGone={onGone}
          enter={enter}
          exit={exit}
          visible={nodes.has(key)}
          isAnimated={isAnimated}
          isNew={wait !== undefined}
          delay={wait}
        >
          {nodes.get(key) ?? shown.current.get(key)}
        </Presence>
      ))}
    </Changes>
  )
}
