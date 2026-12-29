import * as React from "react"
import { cn } from "cn"
import { Image, View } from "react-native"

import type {
  BotFaceColor,
  BotFaceEyes,
  BotFaceShape,
} from "@/registry/fabricator/shared/lib/bot-face-model"
import { BotFace } from "@/registry/native/ui/bot-face"

// Who an agent is, small: its Bot Face, its picture or nothing. The face is a
// picture here: it holds still.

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
}: Omit<React.ComponentProps<typeof View>, "children"> & { agent: Agent }) {
  const { avatar, face } = agent
  if (!face && !avatar) return null
  return (
    <View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      data-slot="agent-mark"
      className={cn("cn-agent-mark shrink-0", className)}
      {...props}
    >
      {face ? (
        <BotFace
          {...face}
          animated={false}
          followPointer={false}
          style={{ width: "100%", height: "100%" }}
        />
      ) : (
        <Image
          source={{ uri: avatar }}
          accessibilityIgnoresInvertColors
          className="cn-agent-mark-picture size-full"
        />
      )}
    </View>
  )
}

export { AgentMark, type Agent }
