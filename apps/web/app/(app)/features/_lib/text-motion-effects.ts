import {
  TEXT_MOTION_LAYERS,
  type TextMotionLayer,
} from "@/styles/base-fabricator/lib/text-motion-model"

/**
 * Turns one entrance layer on or off. The last one stays on, so the text
 * always has something to play, and the list keeps the catalogue's order.
 */
export function toggleEffect(
  selected: readonly TextMotionLayer[],
  layer: TextMotionLayer
): TextMotionLayer[] {
  const isOn = selected.includes(layer)
  if (isOn && selected.length === 1) return [...selected]
  return TEXT_MOTION_LAYERS.filter((option) =>
    option === layer ? !isOn : selected.includes(option)
  )
}
