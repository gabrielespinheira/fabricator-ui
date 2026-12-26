import * as React from "react"
import { cn } from "cn"
import { Image, View } from "react-native"
import { SvgXml } from "react-native-svg"

// A picture on a canvas. React Native's Image can't draw an SVG kept in the
// document, as a `data:` address, so that one is drawn as the SVG it is.

const SVG_DATA = /^data:image\/svg\+xml(?:;charset=[\w-]+)?(;base64)?,/i

function getSvg(source: string): string | null {
  const [head, isBase64] = SVG_DATA.exec(source) ?? []
  if (head === undefined) return null
  const body = source.slice(head.length)
  try {
    return isBase64 ? atob(body) : decodeURIComponent(body)
  } catch {
    return null
  }
}

function CanvasPicture({
  source,
  label,
  className,
  onError,
  ...state
}: {
  source: string
  /** What it shows, for screen readers. */
  label?: string
  className?: string
  onError?: () => void
  [dataAttribute: `data-${string}`]: unknown
}) {
  const svg = React.useMemo(() => getSvg(source), [source])
  if (svg === null)
    return (
      <Image
        source={{ uri: source }}
        accessibilityLabel={label}
        resizeMode="cover"
        onError={onError}
        className={className}
        {...state}
      />
    )
  return (
    <View
      accessible={Boolean(label)}
      accessibilityRole="image"
      accessibilityLabel={label}
      className={cn("overflow-hidden", className)}
      {...state}
    >
      <SvgXml
        xml={svg}
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        onError={onError}
      />
    </View>
  )
}

export { CanvasPicture }
