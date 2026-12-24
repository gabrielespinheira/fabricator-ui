import * as React from "react"
import {
  ShieldCheckIcon,
  ShieldOffIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import { type InvitationStatus } from "@/registry/bases/__base__/blocks/members-01/lib/members-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Badge } from "@/registry/native/ui/badge"
import { Text, TextStyle } from "@/registry/native/ui/text"

const STATUSES: Record<
  InvitationStatus,
  { label: string; variant: "outline" | "warning" | "destructive" }
> = {
  pending: { label: "Pending", variant: "outline" },
  expired: { label: "Expired", variant: "warning" },
  undelivered: { label: "Not delivered", variant: "destructive" },
}

/** Where an invitation stands. People who joined carry no badge. */
export function MembersInvitationBadge({
  status,
}: {
  status: InvitationStatus
}) {
  return (
    <Badge variant={STATUSES[status].variant}>{STATUSES[status].label}</Badge>
  )
}

/**
 * Two-factor as a shield and a word. Off is a warning; On takes the text
 * around it, so a selected row's foreground reaches it too.
 */
export function MembersTwoFactor({ isOn }: { isOn: boolean }) {
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const Icon = isOn ? ShieldCheckIcon : ShieldOffIcon
  const content = (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Two-factor ${isOn ? "on" : "off"}`}
      className="flex-row items-center gap-(--density-6)"
    >
      <Icon size={size} />
      <Text tone={isOn ? undefined : "warning"}>{isOn ? "On" : "Off"}</Text>
    </View>
  )
  return isOn ? (
    content
  ) : (
    <TextStyle className="text-warning-text">{content}</TextStyle>
  )
}
