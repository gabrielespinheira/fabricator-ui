"use client"

import {
  ControlColor,
  ControlFile,
  ControlFill,
  ControlGradient,
  ControlImage,
  Controls,
} from "@/styles/base-fabricator/ui/controls"

const defaults = {
  accent: "#0f766e",
  border: null,
  overlay: "#00000080",
  gradient: {
    type: "linear" as const,
    angle: 90,
    stops: [
      { color: "#0ea5e9", position: 0 },
      { color: "#a855f7", position: 55 },
      { color: "#f97316", position: 100 },
    ],
  },
  fill: { type: "solid" as const, color: "#fde68a" },
  cover: "/placeholder.svg",
  font: { name: "Inter-Variable.woff2", size: 344_064, url: "#" },
}

// Stands in for your storage. The first upload fails, to show the retry.
let uploads = 0

async function upload(file: File) {
  await new Promise((resolve) => setTimeout(resolve, 1200))
  uploads += 1
  if (uploads === 1) throw new Error("The connection was lost.")
  return URL.createObjectURL(file)
}

export default function ControlsColor() {
  return (
    <Controls
      defaultValues={defaults}
      className="w-full max-w-80 rounded-lg border bg-card"
    >
      <ControlColor name="accent" label="Color" />
      <ControlColor name="overlay" label="With alpha" />
      <ControlColor name="border" label="Clearable" clearable />
      <ControlGradient name="gradient" label="Gradient" />
      <ControlFill name="fill" label="Fill" clearable onUpload={upload} />
      <ControlImage name="cover" label="Image" onUpload={upload} />
      <ControlFile
        name="font"
        label="File"
        accept=".woff2,.woff,.ttf"
        onUpload={upload}
      />
    </Controls>
  )
}
