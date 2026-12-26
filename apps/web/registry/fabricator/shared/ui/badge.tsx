import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

// Fabricator override of the upstream badge: adds the status variants info,
// success, warning and error (tinted pills from the status surfaces).
const badgeVariants = cva(
  "cn-badge group/badge inline-flex w-fit max-w-full items-center justify-center overflow-hidden text-center whitespace-normal focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive-mark aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive-mark/40 [&>svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "cn-badge-variant-default",
        secondary: "cn-badge-variant-secondary",
        destructive: "cn-badge-variant-destructive",
        outline: "cn-badge-variant-outline",
        ghost: "cn-badge-variant-ghost",
        link: "cn-badge-variant-link",
        info: "cn-badge-variant-info",
        success: "cn-badge-variant-success",
        warning: "cn-badge-variant-warning",
        error: "cn-badge-variant-error",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
