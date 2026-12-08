"use client"

import * as React from "react"
import { DownloadIcon, RotateCcwIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/radix-fabricator/ui/button"
import {
  ImageGeneration,
  ImageGenerationAction,
  ImageGenerationActions,
  ImageGenerationExpand,
  ImageGenerationMedia,
  ImageGenerationStatus,
  type ImageGenerationStage,
} from "@/styles/radix-fabricator/ui/image-generation"

const IMAGE =
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=900&q=80&auto=format&fit=crop"
const PARTIAL =
  "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=32&q=30&auto=format&fit=crop"

// A stand-in provider: a moment in line, then progress, then a partial image
// that refines, then the result.
const STEPS: { status: ImageGenerationStage; progress?: number; ms: number }[] =
  [
    { status: "queued", ms: 1200 },
    { status: "generating", progress: 0.15, ms: 700 },
    { status: "generating", progress: 0.46, ms: 700 },
    { status: "generating", progress: 0.78, ms: 700 },
    { status: "refining", ms: 1400 },
    { status: "complete", ms: 0 },
  ]

export function ImageGenerationDemo() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)
  const [note, setNote] = React.useState("")
  const current = STEPS[step] ?? STEPS[STEPS.length - 1]

  React.useEffect(() => {
    if (current.ms === 0) return
    const timeout = setTimeout(() => setStep((index) => index + 1), current.ms)
    return () => clearTimeout(timeout)
  }, [current, run])

  return (
    <div className="flex flex-col items-start gap-3">
      <ImageGeneration
        status={current.status}
        progress={current.progress}
        prompt="A quiet mountain landscape at sunrise, low mist, film grain"
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia
          src={current.status === "complete" ? IMAGE : undefined}
          preview={current.status === "refining" ? PARTIAL : undefined}
        >
          <ImageGenerationActions>
            <ImageGenerationAction
              label="Download"
              onClick={() => setNote("Downloaded the image.")}
            >
              <DownloadIcon />
            </ImageGenerationAction>
            <ImageGenerationExpand />
          </ImageGenerationActions>
        </ImageGenerationMedia>
        <ImageGenerationStatus position={2} duration={4700} />
      </ImageGeneration>
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setStep(0)
          setRun((count) => count + 1)
          setNote("")
        }}
      >
        <RotateCcwIcon data-icon="inline-start" />
        Generate again
      </Button>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {note}
      </p>
    </div>
  )
}
