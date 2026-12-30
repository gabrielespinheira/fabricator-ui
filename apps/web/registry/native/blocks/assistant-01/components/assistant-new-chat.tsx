// A new chat: the composer under a short greeting, a little above the middle,
// with a few prompts to start from. On phones the composer already sits where
// the conversation will have it, at the foot of the screen, so the screen
// keeps it there (and the keyboard up) when the first question goes.
import * as React from "react"
import {
  ChartColumnIcon,
  GlobeIcon,
  MailIcon,
  TrendingDownIcon,
} from "@fabricator-ui/icons-react-native"
import { Pressable, ScrollView, View } from "react-native"

import { ASSISTANT_SUGGESTIONS } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-replies"
import {
  type AssistantColumnBox,
  AssistantComposerSlot,
} from "@/registry/native/blocks/assistant-01/components/assistant-column"
import { FluidHoverList, useFluidRow } from "@/registry/native/lib/fluid-hover"
import { BotFace } from "@/registry/native/ui/bot-face"
import { Text, TextStyle } from "@/registry/native/ui/text"

type Suggestion = (typeof ASSISTANT_SUGGESTIONS)[number]

const SUGGESTION_ICONS: Record<Suggestion["id"], React.ReactNode> = {
  growth: <ChartColumnIcon />,
  churn: <TrendingDownIcon />,
  benchmarks: <GlobeIcon />,
  email: <MailIcon />,
}

function AssistantSuggestion({
  suggestion,
  showsDetail,
  onPick,
}: {
  suggestion: Suggestion
  showsDetail: boolean
  onPick: (prompt: string) => void
}) {
  const { rowProps } = useFluidRow({
    itemKey: suggestion.id,
    onActivate: () => onPick(suggestion.prompt),
  })
  return (
    <Pressable
      role="button"
      accessibilityLabel={suggestion.prompt}
      accessibilityHint={suggestion.detail}
      {...rowProps}
      onPress={() => onPick(suggestion.prompt)}
      className="min-h-11 flex-row items-center gap-(--density-12) rounded-(--radius-control) px-(--density-16) py-(--density-8)"
    >
      <TextStyle className="text-muted-foreground">
        {SUGGESTION_ICONS[suggestion.id]}
      </TextStyle>
      <Text className="min-w-0 flex-1 text-foreground">
        {suggestion.prompt}
      </Text>
      {showsDetail ? (
        <Text tone="muted" numberOfLines={1} className="shrink-0">
          {suggestion.detail}
        </Text>
      ) : null}
    </Pressable>
  )
}

export function AssistantNewChat({
  name,
  composer,
  box,
  isPhone,
  isWide,
  onPick,
}: {
  name: string
  /** Under the greeting; left out where the screen docks it at the foot. */
  composer: React.ReactNode | null
  box: AssistantColumnBox
  isPhone: boolean
  /** The column reaches the website's `@2xl`: each prompt says where it looks. */
  isWide: boolean
  onPick: (prompt: string) => void
}) {
  const greeting = (
    <AssistantComposerSlot
      box={box}
      className="items-center gap-(--density-16)"
    >
      <BotFace size="sm" />
      {/* The website balances the lines; iOS at least keeps a word off a
          line of its own. */}
      <Text
        variant="h1"
        lineBreakStrategyIOS="standard"
        className="text-center"
      >
        What are we working on, {name}?
      </Text>
    </AssistantComposerSlot>
  )
  const suggestions = (
    <AssistantComposerSlot box={box} className="pt-(--density-16)">
      <FluidHoverList role="list" aria-label="Suggestions">
        {ASSISTANT_SUGGESTIONS.map((suggestion) => (
          <AssistantSuggestion
            key={suggestion.id}
            suggestion={suggestion}
            showsDetail={isWide}
            onPick={onPick}
          />
        ))}
      </FluidHoverList>
    </AssistantComposerSlot>
  )

  return (
    <ScrollView
      className="min-h-0 flex-1"
      contentContainerClassName={
        isPhone
          ? "grow pt-(--density-gap-24) pb-(--density-16)"
          : "grow pt-(--density-gap-40) pb-(--density-16)"
      }
      keyboardShouldPersistTaps="handled"
    >
      {/* Two parts above and three below, so the group reads as centred. */}
      <View className="flex-2" />
      {greeting}
      {composer === null ? null : (
        <AssistantComposerSlot box={box} className="pt-(--density-gap-24)">
          {composer}
        </AssistantComposerSlot>
      )}
      {suggestions}
      <View className="flex-3" />
    </ScrollView>
  )
}
