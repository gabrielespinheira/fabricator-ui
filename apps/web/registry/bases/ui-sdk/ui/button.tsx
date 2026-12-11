import * as React from "react"
import {
  Button as ButtonPrimitive,
  type ButtonActionDetails,
} from "@ui-sdk/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "cn-button group/button inline-flex max-w-full items-center justify-center whitespace-normal transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "cn-button-variant-default",
        outline: "cn-button-variant-outline",
        secondary: "cn-button-variant-secondary",
        ghost: "cn-button-variant-ghost",
        destructive: "cn-button-variant-destructive",
        link: "cn-button-variant-link",
      },
      size: {
        default: "cn-button-size-default",
        xs: "cn-button-size-xs",
        sm: "cn-button-size-sm",
        lg: "cn-button-size-lg",
        icon: "cn-button-size-icon",
        "icon-xs": "cn-button-size-icon-xs",
        "icon-sm": "cn-button-size-icon-sm",
        "icon-lg": "cn-button-size-icon-lg",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

// Base UI's API (contract 1): `nativeButton` says whether `render` keeps a
// <button>. UI SDK reads that from the rendered element, so it's dropped.
// Children are nodes, and `onClick` may be called with the event alone.
type ButtonProps = Omit<
  React.ComponentProps<typeof ButtonPrimitive>,
  "children" | "onClick"
> &
  VariantProps<typeof buttonVariants> & {
    nativeButton?: boolean
    children?: React.ReactNode
    // A method, so handlers typed for a <button>'s events still fit: `render`
    // can make it a link, so UI SDK types the element as any HTMLElement.
    onClick?(
      event: React.MouseEvent<HTMLElement>,
      details?: ButtonActionDetails
    ): unknown
  }

function Button({
  className,
  variant = "default",
  size = "default",
  nativeButton: _nativeButton,
  ...props
}: ButtonProps) {
  return (
    <ButtonPrimitive
      // A destructive button waits for the person when an agent bridge asks
      // to press it. Pass a sentence to say what it does.
      data-agent-confirm={variant === "destructive" ? "" : undefined}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
