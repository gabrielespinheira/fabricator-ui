// Where a tooltip sits beside its trigger. The primitive only places above or
// below and clamps instead of flipping, so the tooltip places itself on all four
// sides here, the way the website's positioner does. Pure, so it stays testable.

type Side = "top" | "bottom" | "left" | "right"
type Align = "start" | "center" | "end"
type Box = { width: number; height: number }
type Insets = { top?: number; right?: number; bottom?: number; left?: number }

/** The gap between a trigger and its tooltip, on every side. */
export const TOOLTIP_SIDE_OFFSET = 8
/** The gap when an arrow sits in it: the arrow's tip stays about 5 away. */
export const TOOLTIP_ARROW_SIDE_OFFSET = 10
/** The arrow is a square turned 45°, half of it outside the tooltip. */
export const TOOLTIP_ARROW_SIZE = 8
/** How close the arrow comes to the tooltip's rounded ends. */
const ARROW_PADDING = 5

const OPPOSITE: Record<Side, Side> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max))
}

export function getTooltipPlacement({
  side,
  align,
  sideOffset,
  alignOffset,
  trigger,
  content,
  screen,
  insets = {},
}: {
  side: Side
  align: Align
  sideOffset: number
  alignOffset: number
  /** The trigger's place on the screen, as `measure()` reports it. */
  trigger: { pageX: number; pageY: number } & Box
  content: Box
  screen: Box
  insets?: Insets
}) {
  const top = insets.top ?? 0
  const right = insets.right ?? 0
  const bottom = insets.bottom ?? 0
  const left = insets.left ?? 0

  const room = (on: Side) => {
    if (on === "top") return trigger.pageY - top - sideOffset
    if (on === "bottom")
      return (
        screen.height - bottom - trigger.pageY - trigger.height - sideOffset
      )
    if (on === "left") return trigger.pageX - left - sideOffset
    return screen.width - right - trigger.pageX - trigger.width - sideOffset
  }
  const need = (on: Side) =>
    on === "top" || on === "bottom" ? content.height : content.width

  const rendered =
    room(side) < need(side) && room(OPPOSITE[side]) >= need(side)
      ? OPPOSITE[side]
      : side
  const isVertical = rendered === "top" || rendered === "bottom"

  // Along the trigger: its start, middle or end, kept inside the insets.
  const along = (
    start: number,
    length: number,
    size: number,
    min: number,
    max: number
  ) => {
    const aligned =
      align === "start"
        ? start
        : align === "end"
          ? start + length - size
          : start + length / 2 - size / 2
    return clamp(aligned + alignOffset, min, Math.max(min, max - size))
  }

  const position = isVertical
    ? {
        top: clamp(
          rendered === "top"
            ? trigger.pageY - sideOffset - content.height
            : trigger.pageY + trigger.height + sideOffset,
          top,
          Math.max(top, screen.height - bottom - content.height)
        ),
        left: along(
          trigger.pageX,
          trigger.width,
          content.width,
          left,
          screen.width - right
        ),
      }
    : {
        top: along(
          trigger.pageY,
          trigger.height,
          content.height,
          top,
          screen.height - bottom
        ),
        left: clamp(
          rendered === "left"
            ? trigger.pageX - sideOffset - content.width
            : trigger.pageX + trigger.width + sideOffset,
          left,
          Math.max(left, screen.width - right - content.width)
        ),
      }

  // The arrow points at the trigger's middle even when the tooltip was clamped.
  const triggerMiddle = isVertical
    ? trigger.pageX + trigger.width / 2 - position.left
    : trigger.pageY + trigger.height / 2 - position.top
  const length = isVertical ? content.width : content.height
  const arrowOffset = clamp(
    triggerMiddle - TOOLTIP_ARROW_SIZE / 2,
    Math.min(ARROW_PADDING, (length - TOOLTIP_ARROW_SIZE) / 2),
    Math.max(ARROW_PADDING, length - TOOLTIP_ARROW_SIZE - ARROW_PADDING)
  )

  return { side: rendered, ...position, arrowOffset }
}
