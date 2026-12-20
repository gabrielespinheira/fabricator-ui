// Companies are their logo, people their photo or coloured initials. The
// website tints each person's initials with an OKLCH colour from their id;
// React Native draws sRGB, so the same colour goes through the theme's
// converter.
import * as React from "react"
import {
  BookingComIcon,
  FigmaIcon,
  GithubIcon,
  LinearIcon,
  NotionIcon,
  StripeIcon,
  VercelIcon,
  type BrandIconComponent,
} from "@fabricator-ui/icons-react-native/brands"
import { useCSSVariable } from "uniwind"

import { type MailContact } from "@/registry/bases/__base__/blocks/mail-01/lib/mail-model"
import { oklchToHex } from "@/registry/fabricator/surface-tint"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Avatar, AvatarFallback } from "@/registry/native/ui/avatar"
import { Text } from "@/registry/native/ui/text"

const BRANDS: Record<string, BrandIconComponent> = {
  booking: BookingComIcon,
  figma: FigmaIcon,
  github: GithubIcon,
  linear: LinearIcon,
  notion: NotionIcon,
  stripe: StripeIcon,
  vercel: VercelIcon,
}

// The avatar's own sizes (ui/avatar): a logo takes half, as the website's
// `[&_svg]:size-1/2` does.
const AVATAR_TOKENS = {
  sm: "--density-24",
  default: "--density-32",
  lg: "--density-40",
} as const

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
}

/** One hue per person, with text that reads on it in both themes. */
function getInitialsColors(id: string) {
  const hue =
    ([...id].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) * 47) % 360
  return {
    background: oklchToHex(0.88, 0.06, hue),
    text: oklchToHex(0.36, 0.09, hue),
  }
}

/** Who wrote: beside the name it shows, so the picture is decoration. */
export function MailAvatar({
  contact,
  size = "default",
}: {
  contact: MailContact | undefined
  size?: "sm" | "default" | "lg"
}) {
  const brandSize = parseNumber(useCSSVariable(AVATAR_TOKENS[size]), 32) / 2
  const name = contact?.name ?? "Unknown sender"
  const Brand = contact?.brand ? BRANDS[contact.brand] : undefined

  if (Brand) {
    return (
      // No alt: one with it draws the avatar's own fallback beside this one.
      <Avatar size={size}>
        {/* A quiet tile: the logo brings the colour. */}
        <AvatarFallback className="bg-muted">
          <Brand color="brand" size={brandSize} />
        </AvatarFallback>
      </Avatar>
    )
  }

  if (contact?.avatar) {
    return (
      // Keyed by the picture: the native Avatar keeps a loaded picture's
      // state when its src changes, which would hide the next one's initials.
      <Avatar
        key={contact.avatar}
        size={size}
        src={contact.avatar}
        alt=""
        fallback={getInitials(name)}
      />
    )
  }

  const colors = contact ? getInitialsColors(contact.id) : undefined
  return (
    <Avatar key={contact?.id ?? "unknown"} size={size}>
      <AvatarFallback
        style={colors ? { backgroundColor: colors.background } : undefined}
      >
        <Text style={colors ? { color: colors.text } : undefined}>
          {getInitials(name)}
        </Text>
      </AvatarFallback>
    </Avatar>
  )
}
