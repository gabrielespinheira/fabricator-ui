"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  AudioLinesIcon,
  LayersIcon,
  MenuIcon,
  MousePointer2Icon,
  PaletteIcon,
  PenToolIcon,
  ShapesIcon,
  SquircleIcon,
  WavesIcon,
} from "@fabricator-ui/icons"

import { useMediaQuery } from "@/hooks/use-media-query"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"
import { BlueprintPreview } from "@/app/(app)/features/_components/blueprint-preview"
import { BrandingPreview } from "@/app/(app)/features/_components/branding-preview"
import { FluidHoverPreview } from "@/app/(app)/features/_components/fluid-hover-preview"
import { IconsPreview } from "@/app/(app)/features/_components/icons-preview-loader"
import { ScrollFadePreview } from "@/app/(app)/features/_components/scroll-fade-preview"
import { SoundsPreview } from "@/app/(app)/features/_components/sounds-preview"
import { SquirclePreview } from "@/app/(app)/features/_components/squircle-preview"
import { SubmenuAimPreview } from "@/app/(app)/features/_components/submenu-aim-preview"
import { SurfacesPreview } from "@/app/(app)/features/_components/surfaces-preview"
import { FEATURES, type FeatureId } from "@/app/(app)/features/_lib/features"

// The /features previews this section offers, one per tab, with the icon
// beside its name. Only the open tab's preview mounts.
const SHOWN = {
  branding: { Preview: BrandingPreview, Icon: PaletteIcon },
  "fluid-hover": { Preview: FluidHoverPreview, Icon: MousePointer2Icon },
  squircle: { Preview: SquirclePreview, Icon: SquircleIcon },
  "safe-submenus": { Preview: SubmenuAimPreview, Icon: MenuIcon },
  surfaces: { Preview: SurfacesPreview, Icon: LayersIcon },
  sounds: { Preview: SoundsPreview, Icon: AudioLinesIcon },
  "scroll-fade": { Preview: ScrollFadePreview, Icon: WavesIcon },
  blueprint: { Preview: BlueprintPreview, Icon: PenToolIcon },
  icons: { Preview: IconsPreview, Icon: ShapesIcon },
} satisfies Partial<
  Record<FeatureId, { Preview: React.ComponentType; Icon: React.ComponentType }>
>

type ShownFeatureId = keyof typeof SHOWN

function isShownFeatureId(value: unknown): value is ShownFeatureId {
  return typeof value === "string" && value in SHOWN
}

export function FeatureTabs({
  ids,
}: {
  /** The features to show, in order. */
  ids: readonly ShownFeatureId[]
}) {
  const features = ids.flatMap((id) =>
    FEATURES.filter((feature) => feature.id === id).map((feature) => ({
      ...feature,
      id,
    }))
  )
  const [active, setActive] = React.useState<ShownFeatureId>(ids[0])
  // A column of tabs beside the preview on wide screens, a row above it on
  // narrow ones.
  const isWide = useMediaQuery("(min-width: 1024px)")

  return (
    <Tabs
      orientation={isWide ? "vertical" : "horizontal"}
      value={active}
      onValueChange={(value) => {
        if (isShownFeatureId(value)) setActive(value)
      }}
      className="grid gap-8 lg:grid-cols-12 lg:gap-12"
    >
      <div className="-mx-4 scrollbar-hide overflow-x-auto px-4 lg:col-span-3 lg:mx-0 lg:overflow-visible lg:px-0">
        <TabsList
          aria-label="Features"
          className="w-max lg:sticky lg:top-24 lg:w-full"
        >
          {features.map((feature) => {
            const { Icon } = SHOWN[feature.id]
            return (
              <TabsTrigger key={feature.id} value={feature.id}>
                <Icon />
                {feature.name}
              </TabsTrigger>
            )
          })}
        </TabsList>
      </div>
      {features.map((feature) => {
        const { Preview } = SHOWN[feature.id]
        return (
          <TabsContent
            key={feature.id}
            value={feature.id}
            className="flex min-w-0 flex-col gap-6 lg:col-span-9"
          >
            <div className="flex max-w-2xl flex-col gap-2">
              <h3 className="text-[20px] leading-snug font-semibold tracking-[-0.01em]">
                {feature.title}
              </h3>
              <p className="text-[15px] leading-relaxed text-pretty text-muted-foreground">
                {feature.lead}
              </p>
            </div>
            <Preview />
            <Link
              href={feature.docs.href}
              className="group/link flex w-fit items-center gap-1.5 rounded-md text-[14px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              Read the {feature.docs.label} docs
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 transition-transform duration-feedback ease-feedback group-hover/link:translate-x-0.5"
              />
            </Link>
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
