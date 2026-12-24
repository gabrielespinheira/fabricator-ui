import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Text as TextPrimitive } from "react-native"
import Animated from "react-native-reanimated"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  applyDataVariants,
  resolveDataVariants,
} from "@/registry/native/lib/data-variants"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { wrapTextChildren } from "@/registry/native/lib/text-children"

const TextClassContext = React.createContext<string | undefined>(undefined)

// How long this control's text takes to change colour, when it eases at all.
const TextEaseContext = React.createContext<number | null>(null)

const AnimatedTextPrimitive = Animated.createAnimatedComponent(TextPrimitive)

const textBaseVariants = cva("cn-text")

// The shared text styles, as on the website. Set here, they win over the
// control's text a TextStyle passes down; left unset, the control's applies.
const textVariants = cva("", {
  variants: {
    variant: {
      h1: "cn-text-h1",
      h2: "cn-text-h2",
      h3: "cn-text-h3",
      h4: "cn-text-h4",
      h5: "cn-text-h5",
      h6: "cn-text-h6",
      lg: "cn-text-lg",
      base: "cn-text-base",
      sm: "cn-text-sm",
      xs: "cn-text-xs",
    },
    tone: {
      default: "cn-text-tone-default",
      muted: "cn-text-tone-muted",
      inherit: "",
      info: "cn-text-tone-info",
      success: "cn-text-tone-success",
      warning: "cn-text-tone-warning",
      destructive: "cn-text-tone-destructive",
    },
    weight: {
      regular: "cn-text-weight-regular",
      medium: "cn-text-weight-medium",
      semibold: "cn-text-weight-semibold",
      bold: "cn-text-weight-bold",
    },
    tabular: {
      true: "cn-text-tabular",
    },
  },
})

type TextVariant = NonNullable<VariantProps<typeof textVariants>["variant"]>

type TextProps = React.ComponentProps<typeof TextPrimitive> &
  VariantProps<typeof textVariants> & {
    /** Clamp to this many lines with an ellipsis (`numberOfLines`). */
    lines?: number
  }

// Named sizes bring their own line height; `leading-*` chooses one.
const SETS_LINE_HEIGHT = /(^|\s)(leading-|text-(xs|sm|base|lg|xl|\dxl)(\s|$))/

/**
 * Text the website gives 1.5 of line height by inheritance. Inter's own is 1.21,
 * which sets paragraphs tighter than the design. `cn` drops a line height when a
 * font size follows it, so it goes on after the merge.
 */
function withLineHeight(className: string) {
  return SETS_LINE_HEIGHT.test(className)
    ? className
    : `${className} leading-normal`
}

/** Text whose colour follows its control's state on the feedback timing. */
function EasedText({
  className,
  duration,
  style,
  ...props
}: React.ComponentProps<typeof TextPrimitive> & { duration: number }) {
  // The colour goes inline for the transition to see, and there it beats the
  // class, so it has to be the one this element's state picks.
  const { color } = useResolveClassNames(
    cn(applyDataVariants(className ?? "", props))
  )
  return (
    <AnimatedTextPrimitive
      data-slot="text"
      className={className}
      style={[
        typeof color === "string"
          ? {
              color,
              transitionProperty: "color",
              transitionDuration: duration,
              transitionTimingFunction: "ease",
            }
          : undefined,
        style,
      ]}
      {...props}
    />
  )
}

function Text({
  className,
  variant,
  tone,
  weight,
  tabular,
  lines,
  ...props
}: TextProps) {
  const inherited = React.use(TextClassContext)
  const duration = React.use(TextEaseContext)
  const merged = withLineHeight(
    cn(
      textBaseVariants(),
      inherited,
      textVariants({ variant, tone, weight, tabular }),
      className
    )
  )
  const extra = {
    ...(lines !== undefined ? { numberOfLines: lines } : {}),
    ...(variant?.startsWith("h")
      ? { role: "heading" as const, "aria-level": Number(variant.slice(1)) }
      : {}),
  }
  if (duration !== null) {
    return (
      <EasedText className={merged} duration={duration} {...extra} {...props} />
    )
  }
  return (
    <TextPrimitive data-slot="text" className={merged} {...extra} {...props} />
  )
}

function TextEase({ children }: { children?: React.ReactNode }) {
  const motion = useMotion("feedback")
  return <TextEaseContext value={motion.enterMs}>{children}</TextEaseContext>
}

/**
 * What a web element's text and icons inherit from it: React Native has no
 * cascade, so a control passes its text classes and icon colour down.
 */
function TextStyle({
  className,
  eases = false,
  children,
  ...dataProps
}: {
  className?: string
  /** Its colour changes with state: the text eases there, as on the website. */
  eases?: boolean
  children?: React.ReactNode
  /** The state its `data-[…]:` classes read, as the web element's would. */
  [dataAttribute: `data-${string}`]: unknown
}) {
  const inherited = React.use(TextClassContext)
  // No element here for `data-[…]:` to match, so it resolves them itself.
  const merged = cn(inherited, resolveDataVariants(className ?? "", dataProps))
  const { color } = useResolveClassNames(merged)
  const iconSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const inner = (
    <TextClassContext value={merged}>
      <IconProvider
        size={iconSize}
        {...(typeof color === "string" ? { color } : {})}
      >
        {children}
      </IconProvider>
    </TextClassContext>
  )
  return eases ? <TextEase>{inner}</TextEase> : inner
}

/** Children as React Native can draw them: every bare string in a `Text`. */
function renderTextChildren(
  children: React.ReactNode,
  props?: Pick<TextProps, "className" | "lines">
) {
  return wrapTextChildren(children, (text, key) => (
    <Text key={key} {...props}>
      {text}
    </Text>
  ))
}

export {
  renderTextChildren,
  Text,
  TextClassContext,
  TextStyle,
  textVariants,
  type TextProps,
  type TextVariant,
}
