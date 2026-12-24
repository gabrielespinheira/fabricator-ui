// Apart from the client modules, so a Server Component can render Icon with
// the icon component it chose.
import { cn } from "cn"

export const tones = {
  default: cn("text-foreground"),
  muted: cn("text-muted-foreground"),
  primary: cn("text-primary-text"),
  info: cn("text-info-text"),
  success: cn("text-success-text"),
  warning: cn("text-warning-text"),
  destructive: cn("text-destructive-text"),
}
export type Tone = keyof typeof tones
