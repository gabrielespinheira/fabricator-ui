"use client"

import * as React from "react"

import {
  BotFace,
  type BotFaceActions,
} from "@/styles/base-fabricator/ui/bot-face"
import { Button } from "@/styles/base-fabricator/ui/button"

export function BotFaceGestures() {
  const face = React.useRef<BotFaceActions>(null)
  return (
    <div className="flex flex-col items-center gap-(--density-gap-32)">
      <BotFace
        actionsRef={face}
        shape="flower"
        color="amber"
        eyes="round"
        size="lg"
        aria-label="Fabricator assistant"
      />
      <div className="flex flex-wrap justify-center gap-(--density-gap-8)">
        <Button variant="outline" onClick={() => face.current?.play("greet")}>
          Say hello
        </Button>
        <Button variant="outline" onClick={() => face.current?.play("nod")}>
          Yes
        </Button>
        <Button variant="outline" onClick={() => face.current?.play("shake")}>
          No
        </Button>
        <Button variant="outline" onClick={() => face.current?.play("spin")}>
          Spin
        </Button>
        <Button variant="outline" onClick={() => face.current?.play("dizzy")}>
          Dizzy
        </Button>
      </div>
    </div>
  )
}
