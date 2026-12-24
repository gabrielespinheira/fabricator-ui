import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

// The text styles every component shares, as one element: six headings and
// four text sizes. Weight follows the style (headings semibold) unless set.
const textVariants = cva("cn-text", {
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
      inherit: "cn-text-tone-inherit",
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
  defaultVariants: {
    variant: "base",
    tone: "default",
  },
})

type TextVariant = NonNullable<VariantProps<typeof textVariants>["variant"]>

const HEADING_TAGS = {
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  h6: "h6",
} as const

function Text({
  className,
  variant = "base",
  tone = "default",
  weight,
  tabular,
  lines,
  style,
  render,
  ...props
}: useRender.ComponentProps<"p"> &
  VariantProps<typeof textVariants> & {
    /** Clamp to this many lines with an ellipsis. */
    lines?: number
  }) {
  const tag =
    variant && variant in HEADING_TAGS
      ? HEADING_TAGS[variant as keyof typeof HEADING_TAGS]
      : "p"
  return useRender({
    defaultTagName: tag,
    props: mergeProps<"p">(
      {
        className: cn(
          textVariants({ variant, tone, weight, tabular }),
          lines === 1 && "cn-text-truncate",
          lines !== undefined && lines > 1 && "cn-text-clamp",
          className
        ),
        style:
          lines !== undefined && lines > 1
            ? { WebkitLineClamp: lines, ...style }
            : style,
      },
      props
    ),
    render,
    state: {
      slot: "text",
      variant,
      tone,
    },
  })
}

export { Text, textVariants, type TextVariant }
