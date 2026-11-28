"use client"

import * as React from "react"
import * as AnimatedIcons from "@fabricator-ui/icons/animated"

import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"

type Weight = NonNullable<AnimatedIcons.AnimatedIconProps["variant"]>
type AnimatedIcon = typeof AnimatedIcons.BellIcon

const WEIGHTS: { value: Weight; label: string }[] = [
  { value: "outline", label: "Outline" },
  { value: "fill", label: "Fill" },
  { value: "duotone", label: "Duotone" },
]

function isWeight(value: unknown): value is Weight {
  return WEIGHTS.some((weight) => weight.value === value)
}

const ICONS: AnimatedIcon[] = [
  AnimatedIcons.HouseIcon,
  AnimatedIcons.SearchIcon,
  AnimatedIcons.BellIcon,
  AnimatedIcons.MailIcon,
  AnimatedIcons.CalendarIcon,
  AnimatedIcons.MessageCircleIcon,
  AnimatedIcons.HeartIcon,
  AnimatedIcons.StarIcon,
  AnimatedIcons.FolderIcon,
  AnimatedIcons.UploadIcon,
  AnimatedIcons.CloudIcon,
  AnimatedIcons.CameraIcon,
  AnimatedIcons.LockIcon,
  AnimatedIcons.UserIcon,
  AnimatedIcons.SettingsIcon,
  AnimatedIcons.SparklesIcon,
  AnimatedIcons.TrashIcon,
  AnimatedIcons.DownloadIcon,
  AnimatedIcons.BookmarkIcon,
  AnimatedIcons.SendIcon,
  AnimatedIcons.ImageIcon,
  AnimatedIcons.MapPinIcon,
  AnimatedIcons.ClockIcon,
  AnimatedIcons.GiftIcon,
]

function IconCell({
  icon: Icon,
  weight,
}: {
  icon: AnimatedIcon
  weight: Weight
}) {
  const iconRef = React.useRef<AnimatedIcons.AnimatedIconHandle>(null)
  return (
    <span
      onPointerEnter={() => iconRef.current?.startAnimation()}
      className="flex aspect-square items-center justify-center rounded-2xl text-foreground transition-colors duration-feedback ease-feedback hover:bg-hover"
    >
      <Icon ref={iconRef} variant={weight} size={28} />
    </span>
  )
}

export function IconWall() {
  const [weight, setWeight] = React.useState<Weight>("outline")

  return (
    <div className="flex flex-col items-center gap-6">
      <Tabs
        value={weight}
        onValueChange={(value) => {
          if (isWeight(value)) setWeight(value)
        }}
      >
        <TabsList aria-label="Icon drawing">
          {WEIGHTS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div
        aria-hidden="true"
        className="grid w-full grid-cols-6 gap-1 rounded-[28px] bg-surface-2 p-3 shadow-surface-2 [--icon-secondary-opacity:0.32] sm:grid-cols-8 lg:grid-cols-12"
      >
        {ICONS.map((icon, index) => (
          <IconCell key={index} icon={icon} weight={weight} />
        ))}
      </div>
    </div>
  )
}
