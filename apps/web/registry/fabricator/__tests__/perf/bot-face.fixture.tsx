import * as React from "react"

import {
  BotFace,
  type BotFaceState,
} from "@/registry/bases/__base__/ui/bot-face"

import { mountFixture } from "./mount"

const COUNT = 30
const shapes = ["squircle", "circle", "flower", "heart", "hexagon"] as const
const states = [
  "idle",
  "thinking",
  "working",
  "speaking",
  "questioning",
] as const

/** A roster of agents, each busy with something else. */
function Roster({
  state,
  animated,
}: {
  state?: BotFaceState
  animated?: boolean
}) {
  return (
    <div id="roster">
      {Array.from({ length: COUNT }, (_, index) => (
        <BotFace
          key={index}
          shape={shapes[index % shapes.length]!}
          state={state ?? states[index % states.length]!}
          animated={animated}
        />
      ))}
    </div>
  )
}

mountFixture({
  roster: () => <Roster />,
  happy: () => <Roster state="happy" />,
  still: () => <Roster animated={false} />,
  // On screen for hours, so held to twenty frames a second.
  slow: () => <BotFace state="working" frameRate={20} />,
  "three slow": () => (
    <>
      <BotFace state="working" frameRate={20} />
      <BotFace state="thinking" frameRate={20} />
      <BotFace state="speaking" frameRate={20} />
    </>
  ),
  below: () => (
    <div style={{ paddingTop: 3000 }}>
      <Roster />
    </div>
  ),
})
