import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { Spinner } from "@/registry/bases/__base__/ui/spinner"

// While it loads, what's inside keeps its room but not its ink, so the button
// is the same size before, during and after. The text goes through its fill:
// the button's colour stays, and the spinner draws in it. No spinner (a label
// inside the `render` element leaves no place for one), and the label stays.
const buttonVariants = cva(
  "cn-button group/button inline-flex max-w-full items-center justify-center whitespace-normal transition outline-none select-none disabled:pointer-events-none disabled:opacity-50 has-[>[data-slot=button-spinner]]:[text-decoration-color:transparent] has-[>[data-slot=button-spinner]]:[-webkit-text-fill-color:transparent] data-loading:cursor-default data-loading:opacity-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 has-[>[data-slot=button-spinner]]:[&>:not([data-slot=button-spinner])]:opacity-0 [:where(&[data-loading])]:relative",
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

function Button({
  className,
  variant = "default",
  size = "default",
  loading = false,
  disabled,
  focusableWhenDisabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /**
     * Its work is running: a spinner takes the label's place, the button keeps
     * its size and its focus, and a press does nothing.
     */
    loading?: boolean
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      focusableWhenDisabled={focusableWhenDisabled || loading}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {children}
      {loading ? (
        <Spinner
          data-slot="button-spinner"
          className="cn-button-spinner absolute inset-0 m-auto"
        />
      ) : null}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
