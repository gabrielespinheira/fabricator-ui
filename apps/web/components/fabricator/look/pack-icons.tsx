"use client"

import type * as React from "react"
import {
  Home01Icon,
  Notification03Icon,
  SettingsIcon as SettingsHugeIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  BellIcon as BellPhosphorIcon,
  GearIcon,
  HouseIcon as HousePhosphorIcon,
} from "@phosphor-icons/react"
import {
  RiHomeLine,
  RiNotification3Line,
  RiSettingsLine,
} from "@remixicon/react"
import { IconBell, IconHome, IconSettings } from "@tabler/icons-react"
import { BellIcon, HouseIcon, SettingsIcon } from "lucide-react"

import type { SiteIconLibrary } from "@/lib/site-settings"

// Each pack's own house, bell and gear, imported by name: the site's previews
// load a pack's every icon, too much for a picker that shows them all.
const PACK_ICONS: Record<
  Exclude<SiteIconLibrary, "fabricator">,
  React.ReactNode
> = {
  lucide: (
    <>
      <HouseIcon />
      <BellIcon />
      <SettingsIcon />
    </>
  ),
  tabler: (
    <>
      <IconHome />
      <IconBell />
      <IconSettings />
    </>
  ),
  hugeicons: (
    <>
      <HugeiconsIcon icon={Home01Icon} strokeWidth={2} />
      <HugeiconsIcon icon={Notification03Icon} strokeWidth={2} />
      <HugeiconsIcon icon={SettingsHugeIcon} strokeWidth={2} />
    </>
  ),
  phosphor: (
    <>
      <HousePhosphorIcon />
      <BellPhosphorIcon />
      <GearIcon />
    </>
  ),
  remixicon: (
    <>
      <RiHomeLine />
      <RiNotification3Line />
      <RiSettingsLine />
    </>
  ),
}

/** Three icons as another pack draws them. */
export default function PackIcons({
  library,
}: {
  library: keyof typeof PACK_ICONS
}) {
  return PACK_ICONS[library]
}
