// Adapted from shadcn/ui (MIT). See LICENSE.md and NOTICE.md.
import { twMerge } from "cn"

// Hardcoded translucent classes inlined at install time.
const TRANSLUCENT_CLASSES =
  "animate-none! relative bg-popover/70 before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:backdrop-blur-2xl before:backdrop-saturate-150 **:data-[slot$=-item]:focus:bg-foreground/10 **:data-[slot$=-item]:data-highlighted:bg-foreground/10 **:data-[slot$=-separator]:bg-foreground/5 **:data-[slot$=-trigger]:focus:bg-foreground/10 **:data-[slot$=-trigger]:aria-expanded:bg-foreground/10! **:data-[variant=destructive]:focus:bg-foreground/10! **:data-[variant=destructive]:text-accent-foreground! **:data-[variant=destructive]:**:text-accent-foreground!"

// Menu markers occur in quoted class lists, including arguments to cn().
// Leave surrounding JSX, comments and multiline imports alone.
export function resolveMenuClasses(input: string, menuColor: unknown) {
  const inverted =
    menuColor === "inverted" || menuColor === "inverted-translucent"
  const translucent =
    menuColor === "default-translucent" || menuColor === "inverted-translucent"
  return input.replace(
    /"([^"\n]*\bcn-menu-(?:target|translucent)\b[^"\n]*)"/g,
    (_, classes: string) => {
      const clean = classes
        .replace(/\bcn-menu-target\b/g, inverted ? "dark" : "")
        .replace(/\bcn-menu-translucent\b/g, "")
        .trim()
        .replace(/ +/g, " ")
      return (
        '"' +
        (translucent && classes.includes("cn-menu-translucent")
          ? twMerge(clean, TRANSLUCENT_CLASSES)
          : clean) +
        '"'
      )
    }
  )
}
