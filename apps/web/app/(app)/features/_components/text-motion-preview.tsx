"use client"

import * as React from "react"
import { RotateCcwIcon } from "@fabricator-ui/icons"

import { Segmented } from "@/components/fabricator/site-settings"
import {
  type TextMotionBy,
  type TextMotionLayer,
} from "@/styles/base-fabricator/lib/text-motion-model"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  TextMotion,
  TextMotionGroup,
  TextMotionRotate,
} from "@/styles/base-fabricator/ui/text-motion"
import { Toggle } from "@/styles/base-fabricator/ui/toggle"

import { toggleEffect } from "../_lib/text-motion-effects"
import { PreviewStage } from "./preview-stage"

// The entrance layers worth trying; `fall` mirrors `rise`.
const EFFECTS: TextMotionLayer[] = [
  "fade",
  "blur",
  "rise",
  "slide",
  "scale",
  "flip",
  "mask",
  "scramble",
]

type Pieces = Extract<TextMotionBy, "character" | "word" | "line">

const PIECES: { value: Pieces; label: string }[] = [
  { value: "character", label: "Character" },
  { value: "word", label: "Word" },
  { value: "line", label: "Line" },
]

const ROTATING = ["dashboards", "landing pages", "onboarding", "changelogs"]

export function TextMotionPreview() {
  const [effects, setEffects] = React.useState<TextMotionLayer[]>([
    "fade",
    "blur",
    "rise",
  ])
  const [by, setBy] = React.useState<Pieces>("word")
  const [run, setRun] = React.useState(0)
  // Any change plays the text again with the new settings.
  const playKey = `${effects.join("-")}-${by}-${run}`

  return (
    <PreviewStage
      className="flex-col items-stretch gap-8"
      caption="Combine effects and pick the pieces; the text plays again with each change."
      controls={
        <Button variant="outline" size="sm" onClick={() => setRun(run + 1)}>
          <RotateCcwIcon />
          Replay
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Effects"
          className="flex flex-wrap gap-1.5"
        >
          {EFFECTS.map((effect) => (
            <Toggle
              key={effect}
              variant="outline"
              size="sm"
              pressed={effects.includes(effect)}
              onPressedChange={() => setEffects(toggleEffect(effects, effect))}
              className="font-mono text-[12px]"
            >
              {effect}
            </Toggle>
          ))}
        </div>
        <Segmented
          label="Pieces"
          value={by}
          onValueChange={setBy}
          options={PIECES}
        />
      </div>
      <div className="flex min-h-56 flex-col justify-center gap-6 rounded-2xl bg-surface-3 p-6 shadow-surface-3 sm:p-8">
        <TextMotionGroup key={playKey} className="flex flex-col gap-3">
          <p className="text-[32px] leading-[1.1] font-semibold tracking-[calc(var(--font-tracking,1)*-0.02em)] text-balance sm:text-[40px]">
            <TextMotion effect={effects} by={by}>
              {"Make the first line\nland on cue"}
            </TextMotion>
          </p>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            <TextMotion effect={effects} by={by === "line" ? "text" : "word"}>
              {
                "A heading and its paragraph play as one gesture, timed by the project's motion speed."
              }
            </TextMotion>
          </p>
        </TextMotionGroup>
        <div className="flex flex-col gap-2 text-[14px]">
          <p className="text-muted-foreground">
            Built for{" "}
            <TextMotionRotate
              texts={ROTATING}
              effect={["fade", "blur", "rise"]}
              className="font-medium text-foreground"
            />
          </p>
          <p role="status" className="text-muted-foreground">
            <TextMotion effect="fade" loop="shimmer">
              Reading 12 files…
            </TextMotion>
          </p>
        </div>
      </div>
    </PreviewStage>
  )
}
