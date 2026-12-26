"use client"

import {
  Canvas,
  type CanvasNodeRecord,
} from "@/styles/base-fabricator/ui/canvas"
import { createExportKit } from "@/styles/base-fabricator/ui/canvas-export"

/** Stands in for your storage: keeps the picture and answers with its address. */
async function upload(file: File) {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  return URL.createObjectURL(file)
}

const kits = [createExportKit({ onUpload: upload })]

const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 272 144"><rect width="272" height="144" fill="#cfe3f7"/><circle cx="204" cy="38" r="20" fill="#f7c65b"/><path d="M0 144 88 50l58 62 34-34 92 66z" fill="#5b8f7b"/></svg>'
)}`

const nodes: CanvasNodeRecord[] = [
  {
    id: "photo",
    type: "image",
    position: { x: 0, y: 0 },
    width: 272,
    height: 144,
    data: { src: PICTURE, alt: "Hills under a low sun" },
  },
  {
    id: "brief",
    type: "link",
    position: { x: 0, y: 160 },
    data: {
      title: "The brief for the cover",
      url: "https://fabricator.sharphaw.com/docs",
    },
  },
]

export function CanvasExportMedia() {
  return (
    <Canvas
      kits={kits}
      defaultNodes={nodes}
      controls={false}
      minimap={false}
      label="Cover ideas"
      className="h-72 min-h-0 w-full rounded-xl"
    />
  )
}
