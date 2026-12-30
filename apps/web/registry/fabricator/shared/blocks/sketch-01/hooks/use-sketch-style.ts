"use client"

import * as React from "react"

import {
  DEFAULT_STYLE,
  getEdgeStyle,
  getNodeStyle,
  getSharedStyle,
  getStyleChanges,
  getToolParts,
  SKETCH_PARTS,
  type SketchPart,
  type SketchStyle,
} from "@/registry/bases/__base__/blocks/sketch-01/lib/sketch-model"
import { useCanvasValue } from "@/registry/bases/__base__/hooks/use-canvas"
import { type CanvasController } from "@/registry/bases/__base__/lib/canvas-controller"
import { readSketchFill } from "@/registry/bases/__base__/lib/canvas-sketch-look"
import {
  readDash,
  readPenWidth,
} from "@/registry/bases/__base__/lib/canvas-whiteboard-model"

/** The tool every other one's style is read from. */
const MAIN_TOOL = "rectangle"

type View = {
  /** What can be set: for what's selected, or for what's drawn next. */
  parts: readonly SketchPart[]
  /** A part is missing while the selection has more than one of it. */
  style: Partial<SketchStyle>
  hasSelection: boolean
}

function readView({
  api,
  nodes,
  edges,
  selection: { nodeIds, edgeIds },
  tool,
  toolSettings,
}: CanvasController): View {
  if (nodeIds.length + edgeIds.length > 0) {
    const nodeSet = new Set(nodeIds)
    const edgeSet = new Set(edgeIds)
    const { parts, style } = getSharedStyle([
      ...nodes.filter(({ id }) => nodeSet.has(id)).map(getNodeStyle),
      ...edges.filter(({ id }) => edgeSet.has(id)).map(getEdgeStyle),
    ])
    return { parts, style, hasSelection: true }
  }
  const settings = {
    ...DEFAULT_STYLE,
    ...api.getToolSettings(MAIN_TOOL),
    ...toolSettings[MAIN_TOOL],
  }
  const own = getToolParts(tool)
  return {
    parts: own.length > 0 ? own : SKETCH_PARTS,
    style: {
      color: String(settings.color),
      fill: readSketchFill(settings.fill),
      width: readPenWidth(settings.width),
      dash: readDash(settings.dash),
    },
    hasSelection: false,
  }
}

/**
 * The style of what's selected, or of what's drawn next. Changing it does
 * both: the next shape looks like the last one that was changed.
 */
export function useSketchStyle(canvas: CanvasController) {
  // As text, so a drag, which changes nodes on every frame, changes nothing here.
  const text = useCanvasValue(canvas, (state) =>
    JSON.stringify(readView(state))
  )
  const view = React.useMemo(() => JSON.parse(text) as View, [text])
  const { api, store } = canvas

  const setStyle = (patch: Partial<SketchStyle>) => {
    const { tools, nodes, edges, selection } = store.get()
    for (const { id } of tools)
      if (getToolParts(id).length > 0) api.setToolSettings(id, patch)
    const nodeIds = new Set(selection.nodeIds)
    const edgeIds = new Set(selection.edgeIds)
    const changes = getStyleChanges(
      nodes.filter(({ id }) => nodeIds.has(id)),
      edges.filter(({ id }) => edgeIds.has(id)),
      patch
    )
    if (changes.nodes.length + changes.edges.length === 0) return
    // Dragging through colours is one thing to undo.
    api.commit(changes.nodes, changes.edges, {
      key: `style-${Object.keys(patch).join()}`,
    })
  }

  return { ...view, setStyle }
}

export type SketchStyleController = ReturnType<typeof useSketchStyle>
