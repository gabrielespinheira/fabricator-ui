// A person's photo or initials in their own colour; an envelope until they
// join. The website tints the initials with an OKLCH colour from the
// person's id; React Native draws sRGB, so the same colour goes through the
// theme's converter.
import * as React from "react"
import { MailIcon } from "@fabricator-ui/icons-react-native"
import { useCSSVariable } from "uniwind"

import {
  getAvatarHue,
  getInitials,
  type TeamRow,
} from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import { oklchToHex } from "@/registry/fabricator/surface-tint"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Avatar, AvatarFallback } from "@/registry/native/ui/avatar"
import { Text } from "@/registry/native/ui/text"

/** Beside the name it shows, so the picture is decoration. */
export function MembersAvatar({
  row,
  size,
}: {
  row: TeamRow
  size?: "default" | "lg"
}) {
  const icon = parseNumber(useCSSVariable("--density-icon-16"), 16)

  if (row.kind === "invitation") {
    return (
      <Avatar size={size}>
        <AvatarFallback>
          <MailIcon size={icon} />
        </AvatarFallback>
      </Avatar>
    )
  }

  if (row.photo) {
    return (
      // Keyed by the picture: the native Avatar keeps a loaded picture's
      // state when its src changes, which would hide the next one's initials.
      <Avatar
        key={row.photo}
        size={size}
        src={row.photo}
        alt=""
        fallback={getInitials(row.name)}
      />
    )
  }

  const hue = getAvatarHue(row.id)
  return (
    <Avatar key={row.id} size={size}>
      <AvatarFallback style={{ backgroundColor: oklchToHex(0.88, 0.06, hue) }}>
        <Text style={{ color: oklchToHex(0.36, 0.09, hue) }}>
          {getInitials(row.name)}
        </Text>
      </AvatarFallback>
    </Avatar>
  )
}
