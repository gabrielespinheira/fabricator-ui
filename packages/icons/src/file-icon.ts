import { createElement, type ReactElement, type SVGProps } from "react"

import {
  getArtworkViewBox,
  hasA11yProp,
  mergeClasses,
} from "./generated/runtime/attributes.js"
import type { FileIconData } from "./generated/runtime/files.js"
import { toPascalCase } from "./generated/runtime/names.js"

export type FileIconProps = SVGProps<SVGSVGElement> & { size?: number | string }
export type FileIconComponent = (props: FileIconProps) => ReactElement

export function FileIcon({
  data,
  size = 16,
  width,
  height,
  children,
  className,
  ...props
}: FileIconProps & { data: FileIconData }) {
  return createElement(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      viewBox: getArtworkViewBox(24, 24, data.opticalScale),
      width: width ?? size,
      height: height ?? size,
      fill: "none",
      ...(!children && !hasA11yProp(props) && { "aria-hidden": true }),
      ...props,
      className: mergeClasses("fab-icon", `fab-${data.name}`, className),
    },
    ...data.node.map(([tag, attributes], key) =>
      createElement(tag, { ...attributes, key })
    ),
    children
  )
}

export function createFileIcon(data: FileIconData): FileIconComponent {
  const Component = (props: FileIconProps) =>
    createElement(FileIcon, { data, ...props })
  Component.displayName = `${toPascalCase(data.name)}Icon`
  return Component
}
