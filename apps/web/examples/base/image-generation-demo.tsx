"use client"

import * as React from "react"

import {
  ImageGeneration,
  ImageGenerationActions,
  ImageGenerationCopy,
  ImageGenerationDownload,
  ImageGenerationExpand,
  ImageGenerationMedia,
  ImageGenerationRegenerate,
  type ImageGenerationStage,
  ImageGenerationStatus,
} from "@/styles/base-fabricator/ui/image-generation"

const IMAGE =
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=900&q=80&auto=format&fit=crop"
const PARTIAL =
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=32&q=30&auto=format&fit=crop"

// A stand-in provider: a moment in line, then progress, then a partial image
// that refines, then the result.
const STEPS: { status: ImageGenerationStage; progress?: number; ms: number }[] =
  [
    { status: "queued", ms: 1200 },
    { status: "generating", progress: 0.12, ms: 1100 },
    { status: "generating", progress: 0.34, ms: 1100 },
    { status: "generating", progress: 0.58, ms: 1100 },
    { status: "generating", progress: 0.81, ms: 1100 },
    { status: "refining", ms: 1600 },
    { status: "complete", ms: 0 },
  ]

export function ImageGenerationDemo() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)
  const [isStopped, setStopped] = React.useState(false)
  const [note, setNote] = React.useState("")
  const current = STEPS[step] ?? STEPS[STEPS.length - 1]
  const status = isStopped ? "cancelled" : current.status

  React.useEffect(() => {
    if (current.ms === 0 || isStopped) return
    const timeout = setTimeout(() => setStep((index) => index + 1), current.ms)
    return () => clearTimeout(timeout)
  }, [current, run, isStopped])

  const restart = () => {
    setStep(0)
    setStopped(false)
    setRun((count) => count + 1)
    setNote("")
  }

  return (
    <div className="flex flex-col items-start gap-(--density-gap-12)">
      <ImageGeneration
        status={status}
        progress={current.progress}
        prompt="A quiet mountain landscape at sunrise, low mist, film grain"
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia
          src={status === "complete" ? IMAGE : undefined}
          preview={status === "refining" ? PARTIAL : undefined}
          onRetry={restart}
        >
          <ImageGenerationActions>
            <ImageGenerationCopy
              onCopied={() => setNote("Copied the image.")}
            />
            <ImageGenerationDownload />
            <ImageGenerationRegenerate onRegenerate={restart} />
            <ImageGenerationExpand />
          </ImageGenerationActions>
        </ImageGenerationMedia>
        <ImageGenerationStatus
          position={2}
          duration={7300}
          onCancel={() => {
            setStopped(true)
            setNote("")
          }}
        />
      </ImageGeneration>
      <p role="status" className="min-h-5 type-sm text-muted-foreground">
        {note}
      </p>
    </div>
  )
}
