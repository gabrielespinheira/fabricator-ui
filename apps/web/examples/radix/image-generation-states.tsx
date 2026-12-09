"use client"

import * as React from "react"
import { DownloadIcon } from "@fabricator-ui/icons"

import {
  ImageGeneration,
  ImageGenerationAction,
  ImageGenerationActions,
  ImageGenerationExpand,
  ImageGenerationMedia,
  ImageGenerationStatus,
} from "@/styles/radix-fabricator/ui/image-generation"

const PROMPT = "A quiet mountain landscape at sunrise"
const IMAGE =
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=600&q=80&auto=format&fit=crop"
const PARTIAL =
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=32&q=30&auto=format&fit=crop"

export function ImageGenerationStates() {
  const [attempts, setAttempts] = React.useState(0)

  return (
    <div className="grid w-full gap-8 sm:grid-cols-2">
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
            <ImageGenerationAction label="Download">
              <DownloadIcon />
            </ImageGenerationAction>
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
