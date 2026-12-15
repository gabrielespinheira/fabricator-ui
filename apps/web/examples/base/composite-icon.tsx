"use client"

import {
  BellIcon,
  CameraIcon,
  CloudIcon,
  HeartIcon,
  MailIcon,
  StarIcon,
} from "@fabricator-ui/icons"
import {
  BellIcon as BellMotion,
  CameraIcon as CameraMotion,
  CloudIcon as CloudMotion,
  HeartIcon as HeartMotion,
  MailIcon as MailMotion,
  StarIcon as StarMotion,
} from "@fabricator-ui/icons/animated"
import {
  BellIcon as BellDuo,
  CameraIcon as CameraDuo,
  CloudIcon as CloudDuo,
  HeartIcon as HeartDuo,
  MailIcon as MailDuo,
  StarIcon as StarDuo,
} from "@fabricator-ui/icons/duotone"
import {
  BellIcon as BellFill,
  CameraIcon as CameraFill,
  CloudIcon as CloudFill,
  HeartIcon as HeartFill,
  MailIcon as MailFill,
  StarIcon as StarFill,
} from "@fabricator-ui/icons/fill"

import { Icon, Surface } from "@/styles/base-fabricator/lib/composite"

export function CompositeIcon({
  set = "outline",
  size = 32,
  strokeWidth = "auto",
}: {
  set?: "outline" | "solid" | "duotone" | "animated"
  size?: number
  strokeWidth?: "auto" | number
} = {}) {
  const icons = {
    outline: [BellIcon, CameraIcon, CloudIcon, HeartIcon, MailIcon, StarIcon],
    solid: [BellFill, CameraFill, CloudFill, HeartFill, MailFill, StarFill],
    duotone: [BellDuo, CameraDuo, CloudDuo, HeartDuo, MailDuo, StarDuo],
    animated: [
      BellMotion,
      CameraMotion,
      CloudMotion,
      HeartMotion,
      MailMotion,
      StarMotion,
    ],
  }
  const labels = [
    "Notifications",
    "Camera",
    "Cloud",
    "Favorites",
    "Inbox",
    "Star",
  ]
  return (
    <Surface columns={3} gap={8} className="place-items-center">
      {icons[set].map((glyph, index) => (
        <Icon
          key={labels[index]}
          icon={glyph}
          label={labels[index]}
          size={size}
          strokeWidth={strokeWidth === "auto" ? undefined : strokeWidth}
        />
      ))}
    </Surface>
  )
}
