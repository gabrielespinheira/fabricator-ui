// Where an answer comes from: the sites' marks beside the answer, and the
// pages themselves in the list they open. A page opens in the browser, as the
// website's links open a new tab.
import * as React from "react"
import { GlobeIcon } from "@fabricator-ui/icons-react-native"
import {
  type BrandIconComponent,
  HubspotIcon,
  MixpanelIcon,
  PosthogIcon,
  StripeIcon,
  SubstackIcon,
} from "@fabricator-ui/icons-react-native/brands"
import { cn } from "cn"
import { Linking, Pressable, View } from "react-native"
import { useCSSVariable } from "uniwind"

import { type AssistantSource } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text, TextStyle } from "@/registry/native/ui/text"

import { AssistantPopover } from "./assistant-controls"

const SOURCE_LOGOS: Record<string, BrandIconComponent> = {
  "hubspot.com": HubspotIcon,
  "mixpanel.com": MixpanelIcon,
  "posthog.com": PosthogIcon,
  "stripe.com": StripeIcon,
  "substack.com": SubstackIcon,
}

const MAX_MARKS = 3

function AssistantSourceMark({ domain }: { domain: string }) {
  const size = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const Logo = SOURCE_LOGOS[domain]
  if (Logo) return <Logo aria-hidden color="brand" size={size} />
  return (
    <TextStyle className="text-muted-foreground">
      <GlobeIcon aria-hidden size={size} />
    </TextStyle>
  )
}

const openSource = (source: AssistantSource) => {
  Linking.openURL(source.url).catch(() => undefined)
}

function AssistantSourceRow({ source }: { source: AssistantSource }) {
  const { rowProps } = useFluidRow({
    itemKey: source.url,
    onActivate: () => openSource(source),
  })
  return (
    <Pressable
      role="link"
      accessibilityLabel={`${source.title}, ${source.domain}`}
      {...rowProps}
      onPress={() => openSource(source)}
      className="min-h-11 flex-row items-center gap-(--density-8) rounded-(--radius-control) px-(--density-8) py-(--density-6)"
    >
      <AssistantSourceMark domain={source.domain} />
      <Text className="min-w-0 flex-1 text-foreground">{source.title}</Text>
      <Text tone="muted" numberOfLines={1} className="shrink-0">
        {source.domain}
      </Text>
    </Pressable>
  )
}

export function AssistantSourceList({
  sources,
  className,
}: {
  sources: AssistantSource[]
  className?: string
}) {
  return (
    <FluidHoverList
      track="hold"
      role="list"
      aria-label="Sources"
      className={cn("-mx-(--density-8)", className)}
    >
      {sources.map((source) => (
        <AssistantSourceRow key={source.url} source={source} />
      ))}
    </FluidHoverList>
  )
}

export function AssistantSources({ sources }: { sources: AssistantSource[] }) {
  if (sources.length === 0) return null
  const label = `${sources.length} ${sources.length === 1 ? "source" : "sources"}`
  return (
    <AssistantPopover
      title="Sources"
      label={label}
      trigger={
        <>
          <View aria-hidden className="flex-row items-center gap-1">
            {sources.slice(0, MAX_MARKS).map((source) => (
              <AssistantSourceMark key={source.url} domain={source.domain} />
            ))}
          </View>
          <Text>{label}</Text>
        </>
      }
    >
      <AssistantSourceList sources={sources} className="mx-0" />
    </AssistantPopover>
  )
}
