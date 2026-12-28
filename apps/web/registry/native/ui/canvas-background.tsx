import * as React from "react"
import { cva } from "class-variance-authority"
import Animated, { useAnimatedStyle } from "react-native-reanimated"
import Svg, { Circle, Defs, Path, Pattern, Rect } from "react-native-svg"
import { useResolveClassNames } from "uniwind"

import { type CanvasSize } from "@/registry/fabricator/shared/lib/canvas-model"
import { useCanvasSurface } from "@/registry/native/lib/canvas-surface"
import { useCanvasContext } from "@/registry/native/ui/canvas-context"

// The grid behind a native Canvas. One drawing a little larger than the frame
// is shifted by less than a step as the view pans, so panning redraws nothing;
// zooming draws it again now and then, and scales it in between.

type CanvasBackgroundKind = "dots" | "lines" | "cross"

const backgroundVariants = cva("cn-canvas-background")
const backgroundPatternVariants = cva("cn-canvas-background-pattern")

/** How much the zoom changes before the grid is drawn again. */
const STEP = 1.2
/** Room for the frame at either end of a step. */
const SPARE = 1.12
/** Closer than this on screen, a grid is noise. */
const LEAST_GAP = 10

/** The zoom the grid is drawn at: the nearest of a few. */
function getDrawnZoom(zoom: number) {
  return STEP ** Math.round(Math.log(zoom) / Math.log(STEP))
}

function CanvasBackground({
  id,
  kind,
  size,
}: {
  id: string
  kind: CanvasBackgroundKind
  size: CanvasSize
}) {
  const { api, gridSize } = useCanvasContext("CanvasEngine")
  const { x, y, zoom } = useCanvasSurface("CanvasEngine")
  const getZoom = () => getDrawnZoom(api.getViewport().zoom)
  const drawnZoom = React.useSyncExternalStore(
    api.subscribeToViewport,
    getZoom,
    getZoom
  )
  const { opacity } = useResolveClassNames(backgroundVariants())
  const { color } = useResolveClassNames(backgroundPatternVariants())
  const ink = typeof color === "string" ? color : "#d4d4d4"

  let step = Math.max(1, gridSize)
  while (step * drawnZoom < LEAST_GAP) step *= 2
  const gap = step * drawnZoom

  const style = useAnimatedStyle(() => {
    const shown = step * zoom.get()
    // Its own middle is on the grid, so a tile starts half a step before.
    const offset = (value: number) =>
      (((value % shown) + shown) % shown) - shown * 1.5
    return {
      transform: [
        { translateX: offset(x.get()) },
        { translateY: offset(y.get()) },
        { scale: zoom.get() / drawnZoom },
      ],
    }
  })
  const width = size.width * SPARE + gap * 2
  const height = size.height * SPARE + gap * 2
  const middle = gap / 2
  return (
    <Animated.View
      pointerEvents="none"
      data-slot="canvas-background"
      className="absolute top-0 left-0"
      style={[
        {
          transformOrigin: "top left",
          opacity: typeof opacity === "number" ? opacity : 1,
        },
        style,
      ]}
    >
      <Svg width={width} height={height}>
        <Defs>
          <Pattern
            id={id}
            patternUnits="userSpaceOnUse"
            width={gap}
            height={gap}
          >
            {kind === "dots" && (
              <Circle cx={middle} cy={middle} r={1} fill={ink} />
            )}
            {kind === "lines" && (
              <Path
                d={`M${middle} 0V${gap}M0 ${middle}H${gap}`}
                stroke={ink}
                strokeWidth={1}
              />
            )}
            {kind === "cross" && (
              <Path
                d={`M${middle} ${middle - 3}V${middle + 3}M${middle - 3} ${middle}H${middle + 3}`}
                stroke={ink}
                strokeWidth={1}
              />
            )}
          </Pattern>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  )
}

export { CanvasBackground, type CanvasBackgroundKind }
