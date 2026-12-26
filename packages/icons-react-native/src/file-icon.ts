import { createElement, type ReactElement } from "react"
import { Svg, type SvgProps } from "react-native-svg"

import { useIconDefaults } from "./context.js"
import { renderShapes } from "./elements.js"
import { filePalette } from "./generated/file-palette.js"
import {
  getArtworkViewBox,
  hasA11yProp,
} from "./generated/runtime/attributes.js"
import {
  type FileIconData,
  resolveFilePaint,
} from "./generated/runtime/files.js"
import { toPascalCase } from "./generated/runtime/names.js"

export type FileIconProps = SvgProps & { size?: number }
export type FileIconComponent = (props: FileIconProps) => ReactElement

export function FileIcon({
  data,
  size,
  width,
  height,
  children,
  ...props
}: FileIconProps & { data: FileIconData }) {
  const defaults = useIconDefaults()
  const node = resolveFilePaint(data.node, filePalette, defaults.colorScheme)
  const resolvedSize = size ?? defaults.size ?? 16
  return createElement(
    Svg,
    {
      viewBox: getArtworkViewBox(24, 24, data.opticalScale),
      width: width ?? resolvedSize,
      height: height ?? resolvedSize,
      fill: "none",
      ...(!children && !hasA11yProp(props) && { "aria-hidden": true }),
      ...props,
    },
    ...renderShapes(node),
    children
  )
}

export function createFileIcon(data: FileIconData): FileIconComponent {
  const Component = (props: FileIconProps) =>
    createElement(FileIcon, { data, ...props })
  Component.displayName = `${toPascalCase(data.name)}Icon`
  return Component
}
