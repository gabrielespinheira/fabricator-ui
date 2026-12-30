import * as React from "react"
import {
  HouseIcon,
  LockIcon,
  PlusIcon,
  SparklesIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"
import { useCSSVariable } from "uniwind"

import {
  ONBOARDING_OWNER,
  ONBOARDING_SOURCE_MARKS,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-data"
import {
  getPreview,
  getReadableColor,
  getSourceName,
  type OnboardingAnswers,
  type OnboardingPreview as Preview,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { findOnboardingPerson } from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-people"
import {
  OnboardingAvatar,
  OnboardingAvatarStack,
} from "@/registry/native/blocks/onboarding-01/components/onboarding-avatar"
import { OnboardingMark } from "@/registry/native/blocks/onboarding-01/components/onboarding-mark"
import {
  OnboardingArrival,
  OnboardingFill,
} from "@/registry/native/blocks/onboarding-01/components/onboarding-motion"
import { OnboardingPreviewView } from "@/registry/native/blocks/onboarding-01/components/onboarding-preview-view"
import { ONBOARDING_USE_ICONS } from "@/registry/native/blocks/onboarding-01/components/onboarding-step-use"
import { reaches } from "@/registry/native/hooks/use-content-width"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { DensityScope } from "@/registry/native/ui/density"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text, TextStyle } from "@/registry/native/ui/text"

// The ground is the picked color, this much of it over the page.
const TINT = 0.14

/**
 * The signature: the workspace being set up, built from the real components
 * and redrawn by every answer. It is a picture, so nothing in it can be
 * reached, and it keeps the website's sizes instead of a touch screen's.
 */
export function OnboardingPreview({
  answers,
  isCompact = false,
  className,
}: {
  answers: OnboardingAnswers
  isCompact?: boolean
  className?: string
}) {
  const [width, setWidth] = React.useState(0)
  const preview = getPreview(answers)
  const people = [
    ONBOARDING_OWNER,
    ...preview.invited.map(findOnboardingPerson),
  ]

  return (
    <View
      aria-hidden
      pointerEvents="none"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      className={cn(
        "relative overflow-hidden rounded-(--radius-surface) bg-background",
        className
      )}
    >
      <OnboardingFill
        color={preview.color}
        className="absolute inset-0"
        style={{ opacity: TINT }}
      />
      {width > 0 ? (
        <DensityScope density={isCompact ? "compact" : "default"}>
          <View className="bg-app-shell-frame absolute start-(--density-32) end-0 top-(--density-32) bottom-0 overflow-hidden rounded-tl-(--radius-surface) shadow-surface-3">
            <PreviewAddress address={preview.address} />
            <View className="min-h-0 flex-1 flex-row">
              {reaches(width, "md") ? (
                <PreviewSidebar preview={preview} />
              ) : null}
              <View className="min-w-0 flex-1 gap-(--density-16) rounded-tl-(--radius-surface) bg-background p-(--density-gap-24) shadow-surface-2">
                {preview.view && answers.use ? (
                  <>
                    <View className="flex-row items-center gap-(--density-12)">
                      <Text className="text-xl font-semibold tracking-tight">
                        {preview.title}
                      </Text>
                      <View className="ms-auto">
                        <OnboardingAvatarStack
                          people={people.slice(0, 6)}
                          ringClassName="border-background"
                        />
                      </View>
                      <PreviewButton color={preview.color} />
                    </View>
                    <OnboardingPreviewView
                      key={`${answers.use}-${preview.view}`}
                      use={answers.use}
                      view={preview.view}
                      sources={preview.sources}
                      people={people}
                    />
                  </>
                ) : (
                  <Empty>
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <SparklesIcon />
                      </EmptyMedia>
                      <EmptyTitle>Your workspace takes shape here</EmptyTitle>
                      <EmptyDescription>
                        Every answer changes it.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </View>
            </View>
          </View>
        </DensityScope>
      ) : null}
    </View>
  )
}

function useSmallIcon() {
  return parseNumber(useCSSVariable("--density-icon-14"), 14)
}

function PreviewAddress({ address }: { address: string }) {
  const iconSize = useSmallIcon()
  const [lead, ...rest] = address.split(".")
  return (
    <TextStyle className="text-muted-foreground">
      <View className="h-(--density-40) shrink-0 flex-row items-center gap-(--density-6) px-(--density-16)">
        <LockIcon size={iconSize} />
        <Text numberOfLines={1} className="shrink">
          <Text tone="default">{lead}</Text>.{rest.join(".")}
        </Text>
      </View>
    </TextStyle>
  )
}

/** The page's own action, in the picked color. */
function PreviewButton({ color }: { color: string }) {
  const iconSize = useSmallIcon()
  const textColor = getReadableColor(color)
  return (
    <OnboardingFill
      color={color}
      className="h-(--density-32) shrink-0 flex-row items-center gap-(--density-6) rounded-(--radius-control) px-(--density-12)"
    >
      <PlusIcon size={iconSize} color={textColor} />
      <Text weight="medium" style={{ color: textColor }}>
        New
      </Text>
    </OnboardingFill>
  )
}

function PreviewSidebar({ preview }: { preview: Preview }) {
  return (
    <View className="w-56 shrink-0 gap-(--density-gap-20) px-(--density-10) pb-(--density-12)">
      <View className="flex-row items-center gap-(--density-8) px-(--density-4)">
        <OnboardingMark name={preview.name} color={preview.color} />
        <Text numberOfLines={1} weight="medium" className="shrink">
          {preview.name}
        </Text>
      </View>
      <View>
        {preview.nav.map((item) => {
          const Icon =
            item.id === "home" ? HouseIcon : ONBOARDING_USE_ICONS[item.id]
          return (
            <NavRow key={item.id} label={item.label} isActive={item.isActive}>
              <Icon />
            </NavRow>
          )
        })}
      </View>
      {preview.teams.length > 0 ? (
        <NavGroup label="Teams">
          {preview.teams.map((team, index) => (
            <NavRow key={team} label={team}>
              <TeamDot index={index} />
            </NavRow>
          ))}
        </NavGroup>
      ) : null}
      {preview.sources.length > 0 ? (
        <NavGroup label="In sync">
          {preview.sources.map((source) => {
            const Mark = ONBOARDING_SOURCE_MARKS[source]
            return (
              <NavRow key={source} label={getSourceName(source)}>
                {Mark ? <Mark size={16} color="brand" /> : null}
              </NavRow>
            )
          })}
        </NavGroup>
      ) : null}
      <View className="mt-auto flex-row items-center gap-(--density-8) px-(--density-4)">
        <OnboardingAvatar person={ONBOARDING_OWNER} />
        <Text numberOfLines={1} className="shrink">
          {ONBOARDING_OWNER.name}
        </Text>
      </View>
    </View>
  )
}

function NavGroup({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <OnboardingArrival>
      <Text
        variant="sm"
        tone="muted"
        className="px-(--density-8) pb-(--density-4)"
      >
        {label}
      </Text>
      {children}
    </OnboardingArrival>
  )
}

function NavRow({
  label,
  isActive = false,
  children,
}: {
  label: string
  isActive?: boolean
  /** The mark before the label. */
  children: React.ReactNode
}) {
  return (
    <TextStyle
      className={isActive ? "text-foreground" : "text-muted-foreground"}
    >
      <OnboardingArrival
        className={cn(
          "h-(--density-32) flex-row items-center gap-(--density-8) rounded-(--radius-control) px-(--density-8)",
          isActive && "bg-active"
        )}
      >
        {children}
        <Text numberOfLines={1} className="shrink">
          {label}
        </Text>
      </OnboardingArrival>
    </TextStyle>
  )
}

function TeamDot({ index }: { index: number }) {
  const color = useCSSVariable(`--chart-series-${index + 1}`)
  return (
    <View
      className="mx-1 size-2 rounded-full"
      style={{ backgroundColor: typeof color === "string" ? color : undefined }}
    />
  )
}
