import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { useWindowDimensions, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

// Fabricator's alert: the status variants info, success, warning and error, and
// a `contrast` prop. Low contrast keeps the neutral surface and colours only the
// icon; high contrast washes the alert in the status surface.
const alertVariants = cva("cn-alert relative w-full flex-row", {
  variants: {
    variant: {
      default: "cn-alert-variant-default",
      destructive: "cn-alert-variant-destructive",
      info: "cn-alert-variant-info",
      success: "cn-alert-variant-success",
      warning: "cn-alert-variant-warning",
      error: "cn-alert-variant-error",
    },
    contrast: {
      low: "cn-alert-contrast-low",
      high: "cn-alert-contrast-high",
    },
  },
  defaultVariants: {
    variant: "default",
    contrast: "low",
  },
})

const alertIconVariants = cva("", {
  variants: {
    variant: {
      default: "cn-alert-icon-variant-default",
      destructive: "cn-alert-icon-variant-destructive",
      info: "cn-alert-icon-variant-info",
      success: "cn-alert-icon-variant-success",
      warning: "cn-alert-icon-variant-warning",
      error: "cn-alert-icon-variant-error",
    },
  },
})

const alertDescriptionVariants = cva("cn-alert-description", {
  variants: {
    variant: {
      default: "",
      destructive: "cn-alert-description-variant-destructive",
      info: "cn-alert-description-variant-info",
      success: "cn-alert-description-variant-success",
      warning: "cn-alert-description-variant-warning",
      error: "cn-alert-description-variant-error",
    },
  },
})

type AlertVariant = NonNullable<VariantProps<typeof alertVariants>["variant"]>
type AlertContrast = NonNullable<VariantProps<typeof alertVariants>["contrast"]>

// React Native has no `*:data-[slot=…]`: the description reads the variant
// from here, and the action the first line's height it centres on.
const AlertContext = React.createContext<{
  variant: AlertVariant
  contrast: AlertContrast
  firstLine: number
}>({ variant: "default", contrast: "low", firstLine: 20 })

function isPart(child: React.ReactNode, ...parts: unknown[]) {
  return React.isValidElement(child) && parts.includes(child.type)
}

function Alert({
  className,
  variant = "default",
  contrast = "low",
  children,
  ...props
}: React.ComponentProps<typeof View> & VariantProps<typeof alertVariants>) {
  const resolvedVariant = variant ?? "default"
  const { fontScale } = useWindowDimensions()
  const parts = React.Children.toArray(children)
  const hasTitle = parts.some((part) => isPart(part, AlertTitle))
  // The icon grows a step beside a title, to balance its weight.
  const [lineHeight, mediaToken] = useCSSVariable([
    hasTitle ? "--type-subtitle-leading" : "--type-body-leading",
    hasTitle ? "--density-icon-18" : "--density-icon-16",
  ])
  const firstLine = parseNumber(lineHeight, hasTitle ? 22 : 20) * fontScale
  const mediaSize = parseNumber(mediaToken, hasTitle ? 18 : 16)
  const mediaInset = (firstLine - mediaSize) / 2
  // No grid here: the title and description get a column of their own, and
  // anything else, an icon on the website, sits beside it.
  const actions = parts.filter((part) => isPart(part, AlertAction))
  const body = parts.filter(
    (part) =>
      typeof part !== "object" || isPart(part, AlertTitle, AlertDescription)
  )
  const media = parts.filter(
    (part) => !actions.includes(part) && !body.includes(part)
  )
  const context = React.useMemo(
    () => ({
      variant: resolvedVariant,
      contrast: contrast ?? "low",
      firstLine,
    }),
    [resolvedVariant, contrast, firstLine]
  )
  return (
    <AlertContext value={context}>
      <TextStyle className="cn-alert-text">
        <View
          data-slot="alert"
          data-variant={variant}
          data-contrast={contrast}
          data-action={actions.length > 0}
          role="alert"
          className={cn(alertVariants({ variant, contrast }), className)}
          {...props}
        >
          {media.length > 0 ? (
            <TextStyle className={alertIconVariants({ variant })}>
              <IconProvider size={mediaSize}>
                <View
                  className="cn-alert-media shrink-0 self-start"
                  style={{ marginTop: mediaInset }}
                >
                  {media}
                </View>
              </IconProvider>
            </TextStyle>
          ) : null}
          <View className="cn-alert-body min-w-0 flex-1">
            {renderTextChildren(body)}
          </View>
          {actions}
        </View>
      </TextStyle>
    </AlertContext>
  )
}

function AlertTitle({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      data-slot="alert-title"
      className={cn("cn-alert-title", className)}
      {...props}
    />
  )
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { variant, contrast } = React.use(AlertContext)
  return (
    <Text
      data-slot="alert-description"
      data-contrast={contrast}
      className={cn(alertDescriptionVariants({ variant }), className)}
      {...props}
    />
  )
}

// A box one first line tall beside the text, so a control taller than the
// line overflows it evenly and stays centred on it.
function AlertAction({
  className,
  children,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const { firstLine } = React.use(AlertContext)
  return (
    <View
      data-slot="alert-action"
      className={cn("cn-alert-action", className)}
      style={[{ height: firstLine }, style]}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

export { Alert, AlertAction, AlertDescription, AlertTitle }
