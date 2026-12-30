// The workspace's logo. The website uploads a picture; here the logo is one
// of a few sample marks, each drawn as an icon on the brand color, so the block
// needs no file picker. The setting holds the mark's id where the website
// holds the picture's address.
import * as React from "react"
import {
  FeatherIcon,
  HexagonIcon,
  LeafIcon,
  MountainIcon,
  OrbitIcon,
  ZapIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { getTextOn } from "@/registry/bases/__base__/blocks/settings-01/lib/settings-color-model"
import { Text } from "@/registry/native/ui/text"

export const SETTINGS_MARKS = [
  { id: "mark:hexagon", label: "Hexagon", icon: HexagonIcon },
  { id: "mark:mountain", label: "Mountain", icon: MountainIcon },
  { id: "mark:leaf", label: "Leaf", icon: LeafIcon },
  { id: "mark:bolt", label: "Bolt", icon: ZapIcon },
  { id: "mark:orbit", label: "Orbit", icon: OrbitIcon },
  { id: "mark:feather", label: "Feather", icon: FeatherIcon },
] as const

export function getMarkLabel(logo: string | null) {
  return SETTINGS_MARKS.find((mark) => mark.id === logo)?.label ?? null
}

/** The workspace's mark, or its first letter, on the brand color. */
export function SettingsLogo({
  name,
  logo,
  color,
  size,
  textVariant = "h3",
  className,
}: {
  name: string
  logo: string | null
  color: string
  /** The icon's size; the tile is sized by its className. */
  size: number
  textVariant?: "h3" | "lg" | "base" | "sm"
  className?: string
}) {
  const mark = SETTINGS_MARKS.find((candidate) => candidate.id === logo)
  const textOn = getTextOn(color)
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={cn(
        "items-center justify-center overflow-hidden rounded-(--radius-surface)",
        className
      )}
      // The brand color is the workspace's data, not a style of the app's.
      style={{ backgroundColor: color }}
    >
      {mark ? (
        <mark.icon size={size} color={textOn} />
      ) : (
        <Text variant={textVariant} weight="semibold" style={{ color: textOn }}>
          {name.trim().charAt(0).toUpperCase() || "A"}
        </Text>
      )}
    </View>
  )
}
