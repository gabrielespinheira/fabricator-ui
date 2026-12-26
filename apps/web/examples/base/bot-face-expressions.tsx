import {
  BotFace,
  type BotFaceColor,
  type BotFaceShape,
  type BotFaceState,
} from "@/styles/base-fabricator/ui/bot-face"

const faces: [BotFaceState, BotFaceShape, BotFaceColor][] = [
  ["idle", "squircle", "violet"],
  ["listening", "circle", "blue"],
  ["thinking", "blob", "indigo"],
  ["searching", "droplet", "teal"],
  ["reading", "square", "green"],
  ["writing", "pill", "orange"],
  ["working", "hexagon", "amber"],
  ["speaking", "circle", "pink"],
  ["waiting", "squircle", "teal"],
  ["questioning", "pentagon", "blue"],
  ["awaiting-permission", "square", "violet"],
  ["error", "burst", "red"],
  ["sleeping", "droplet", "indigo"],
  ["happy", "flower", "amber"],
  ["celebrating", "star", "pink"],
  ["love", "heart", "red"],
  ["laughing", "circle", "orange"],
  ["proud", "hexagon", "green"],
  ["surprised", "squircle", "blue"],
  ["confused", "blob", "teal"],
  ["skeptical", "pentagon", "gray"],
  ["bored", "pill", "neutral"],
  ["shy", "clover", "pink"],
  ["sad", "droplet", "blue"],
  ["scared", "flower", "violet"],
  ["angry", "triangle", "red"],
]

export function BotFaceExpressions() {
  return (
    <ul className="flex w-full max-w-3xl flex-wrap justify-center gap-y-(--density-gap-32) p-4">
      {faces.map(([state, shape, color]) => (
        <li
          key={state}
          className="flex w-28 flex-col items-center gap-(--density-gap-16)"
        >
          <BotFace
            state={state}
            shape={shape}
            color={color}
            style={{ width: 64, height: 64 }}
          />
          <code className="text-center type-xs text-muted-foreground">
            {state}
          </code>
        </li>
      ))}
    </ul>
  )
}
