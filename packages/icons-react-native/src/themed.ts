// The root entry's exports, with icons that draw the provider's `variant`:
// moving to it is an import change.
export * from "./generated/themed.js"
export {
  IconProvider,
  FOREGROUND,
  type ColorScheme,
  type IconDefaults,
} from "./context.js"
export { createIcon } from "./create-icon.js"
export {
  createThemedIcon,
  type ThemedIconComponent,
  type ThemedIconProps,
} from "./create-themed-icon.js"
export { Icon, renderIcon, type IconComponent, type IconProps } from "./icon.js"
export type {
  IconData,
  IconElement,
  IconWeight,
} from "./generated/runtime/types.js"
export { getAutoStrokeWidth } from "./generated/runtime/attributes.js"
