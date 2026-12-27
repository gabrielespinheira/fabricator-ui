"use client"

import * as React from "react"
import { DownloadIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  Canvas,
  type CanvasEdgeRecord,
  type CanvasNodeRecord,
  useCanvasController,
} from "@/styles/base-fabricator/ui/canvas"
import { diagramKit } from "@/styles/base-fabricator/ui/canvas-diagram"
import {
  type CanvasExport,
  exportCanvas,
  exportKit,
  saveCanvasFile,
} from "@/styles/base-fabricator/ui/canvas-export"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

const kits = [diagramKit, exportKit]

const nodes: CanvasNodeRecord[] = [
  {
    id: "idea",
    type: "pill",
    position: { x: 0, y: 0 },
    color: "green",
    data: { text: "New idea" },
  },
  {
    id: "useful",
    type: "diamond",
    position: { x: -4, y: 108 },
    width: 152,
    height: 108,
    color: "orange",
    data: { text: "Worth a try?" },
  },
  {
    id: "test",
    type: "rectangle",
    position: { x: 232, y: 132 },
    color: "blue",
    data: { text: "Test it for a week" },
  },
  {
    id: "docs",
    type: "link",
    position: { x: 200, y: 0 },
    data: {
      title: "How we test ideas",
      url: "https://fabricator.sharphaw.com/docs",
    },
  },
]

const edges: CanvasEdgeRecord[] = [
  {
    id: "1",
    type: "orthogonal",
    source: "idea",
    target: "useful",
    markers: { end: "arrow" },
  },
  {
    id: "2",
    type: "orthogonal",
    source: "useful",
    target: "test",
    label: "Yes",
    markers: { end: "arrow" },
  },
]

const FORMATS = [
  { id: "mermaid", label: "Mermaid" },
  { id: "svg", label: "SVG" },
  { id: "png", label: "PNG" },
  { id: "json", label: "JSON" },
]

export function CanvasExportDemo() {
  const canvas = useCanvasController({
    kits,
    defaultNodes: nodes,
    defaultEdges: edges,
  })
  const { nodes: shownNodes, edges: shownEdges } = canvas
  const [format, setFormat] = React.useState("mermaid")
  const [file, setFile] = React.useState<CanvasExport | null>(null)

  React.useEffect(() => {
    let isCurrent = true
    // A moment after the last change: a drag moves things many times a second.
    const timer = setTimeout(() => {
      void exportCanvas(canvas, { format, title: "Testing ideas" }).then(
        (next) => {
          if (isCurrent) setFile(next)
        }
      )
    }, 150)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [canvas, format, shownNodes, shownEdges])

  return (
    <div className="flex w-full flex-col gap-(--density-gap-12)">
      <Canvas
        controller={canvas}
        label="Testing ideas"
        className="h-[360px] w-full rounded-xl"
      />
      <div className="flex flex-wrap items-center gap-(--density-gap-8)">
        <ToggleGroup
          aria-label="Format"
          value={[format]}
          onValueChange={([next]) => next && setFormat(next)}
        >
          {FORMATS.map(({ id, label }) => (
            <ToggleGroupItem key={id} value={id}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <Button
          size="sm"
          className="ms-auto"
          disabled={!file}
          onClick={() => file && saveCanvasFile(file)}
        >
          <DownloadIcon data-icon="inline-start" />
          Save
        </Button>
      </div>
      <div className="flex h-56 flex-col overflow-auto rounded-xl bg-muted p-4">
        {file?.format === "png" ? (
          <img
            src={file.content}
            alt="Testing ideas, drawn"
            className="m-auto max-h-full"
          />
        ) : (
          <pre className="font-mono type-code whitespace-pre-wrap">
            {file?.content}
          </pre>
        )}
      </div>
      {file && file.notes.length > 0 && (
        <p role="status" className="type-sm text-muted-foreground">
          {file.notes[0]?.message}
        </p>
      )}
    </div>
  )
}
