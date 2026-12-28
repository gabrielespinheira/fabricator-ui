"use client"

import * as React from "react"

import {
  ImageGeneration,
  ImageGenerationActions,
  ImageGenerationCopy,
  ImageGenerationDownload,
  ImageGenerationExpand,
  ImageGenerationMedia,
  ImageGenerationStatus,
} from "@/styles/base-fabricator/ui/image-generation"

const PROMPT = "A quiet mountain landscape at sunrise"
const IMAGE =
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=600&q=80&auto=format&fit=crop"
const PARTIAL =
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=32&q=30&auto=format&fit=crop"

export function ImageGenerationStates() {
  const [attempts, setAttempts] = React.useState(0)

  return (
    <div className="grid w-full gap-x-(--density-gap-24) gap-y-(--density-gap-32) sm:grid-cols-2">
      <ImageGeneration
        status="queued"
        prompt={PROMPT}
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia />
        <ImageGenerationStatus position={2} />
      </ImageGeneration>
      <ImageGeneration
        status="generating"
        progress={0.42}
        prompt={PROMPT}
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia />
        <ImageGenerationStatus />
      </ImageGeneration>
      <ImageGeneration
        status="refining"
        prompt={PROMPT}
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia preview={PARTIAL} />
        <ImageGenerationStatus />
      </ImageGeneration>
      <ImageGeneration
        status="complete"
        prompt={PROMPT}
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia src={IMAGE}>
          <ImageGenerationActions>
            <ImageGenerationCopy />
            <ImageGenerationDownload />
            <ImageGenerationExpand />
          </ImageGenerationActions>
        </ImageGenerationMedia>
        <ImageGenerationStatus duration={14_000} />
      </ImageGeneration>
      <ImageGeneration
        status="error"
        prompt={PROMPT}
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia
          error={
            attempts === 0
              ? "The prompt was flagged by the provider's safety filter."
              : `Still flagged after ${attempts} ${attempts === 1 ? "retry" : "retries"}.`
          }
          onRetry={() => setAttempts((count) => count + 1)}
        />
        <ImageGenerationStatus />
      </ImageGeneration>
      <ImageGeneration
        status="cancelled"
        prompt={PROMPT}
        width={1024}
        height={1024}
      >
        <ImageGenerationMedia onRetry={() => {}} />
        <ImageGenerationStatus />
      </ImageGeneration>
      <ImageGeneration
        status="generating"
        prompt="A wide coastline at dusk, long exposure"
        width={1792}
        height={1024}
        size="fluid"
        className="sm:col-span-2"
      >
        <ImageGenerationMedia />
        <ImageGenerationStatus />
      </ImageGeneration>
    </div>
  )
}
