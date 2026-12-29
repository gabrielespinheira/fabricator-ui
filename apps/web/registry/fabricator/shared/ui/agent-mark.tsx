"use client"

// Who an agent is, small: its Bot Face, its picture or nothing. The face is a
// picture here: it holds still, and it loads only where there is one.
import * as React from "react"
import { cn } from "cn"

import type {
  BotFaceColor,
  BotFaceEyes,
  BotFaceShape,
} from "@/registry/bases/__base__/lib/bot-face-model"

const LazyBotFace = React.lazy(async () => ({
  default: (await import("@/registry/bases/__base__/ui/bot-face")).BotFace,
}))

/** An agent by name, with its look. A Thread author is one. */
type Agent = {
  name: string
  avatar?: string
  /** A Bot Face as its picture, instead of `avatar`. */
  face?: { shape?: BotFaceShape; color?: BotFaceColor; eyes?: BotFaceEyes }
}

/** An agent's face or picture beside its name; nothing for one with neither. */
function AgentMark({
  agent,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & { agent: Agent }) {
  const { avatar, face } = agent
  if (!face && !avatar) return null
  return (
    <span
      aria-hidden
      data-slot="agent-mark"
      className={cn("cn-agent-mark block shrink-0", className)}
      {...props}
    >
      {face ? (
        // The span holds the size, so the face arrives without moving a word.
        <React.Suspense fallback={null}>
          <LazyBotFace
            {...face}
            animated={false}
            followPointer={false}
            className="block"
            style={{ width: "100%", height: "100%" }}
          />
        </React.Suspense>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- any host, any size
        <img src={avatar} alt="" loading="lazy" decoding="async" />
      )}
    </span>
  )
}

export { AgentMark, type Agent }
