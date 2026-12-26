// The page every auth screen shares, as on the website: on a tablet a panel
// holds the screen and the shell around it the way to the others, a share of
// the screen's height down. A phone has no room for a card, so the screen is
// the panel there, clear of the keyboard.
import * as React from "react"
import { GalleryVerticalEndIcon } from "@fabricator-ui/icons-react-native"
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import { useCSSVariable } from "uniwind"

import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** The website's `sm:` breakpoint, where the screen becomes a card. */
const WIDE = 640

/** A link in running text: the line stays, the target reaches 44pt. */
export function TextLink({
  onPress,
  children,
  tone = "default",
  className,
}: {
  onPress: () => void
  children: string
  tone?: "default" | "muted"
  className?: string
}) {
  return (
    <Pressable
      role="link"
      hitSlop={12}
      className="active:opacity-70"
      onPress={onPress}
    >
      <Text
        tone={tone}
        weight={tone === "default" ? "medium" : undefined}
        className={className}
      >
        {children}
      </Text>
    </Pressable>
  )
}

// Your own pages. Each opens through the block's `onOpenURL`.
export const AUTH_LINKS = {
  help: "https://acme.com/help",
  status: "https://acme.com/status",
  terms: "https://acme.com/terms",
  privacy: "https://acme.com/privacy",
} as const

export function AuthFrame({
  aside,
  onOpenURL,
  children,
}: {
  /** The way to the other screens. */
  aside?: React.ReactNode
  onOpenURL: (url: string) => void
  children: React.ReactNode
}) {
  const { width, height } = useWindowDimensions()
  const isWide = width >= WIDE
  // The website's clamp(24px, 11svh, 10rem).
  const top = isWide ? Math.min(160, Math.max(24, height * 0.11)) : undefined

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-surface-0"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow pt-safe pb-safe px-safe"
      >
        <View
          className="mx-auto w-full max-w-110 grow px-(--density-20) pt-(--density-gap-24) pb-(--density-gap-24) sm:px-(--density-16)"
          style={top === undefined ? undefined : { paddingTop: top }}
        >
          <View className="sm:rounded-(--radius-card) sm:bg-muted sm:p-(--density-4)">
            <View className="gap-(--density-gap-24) sm:rounded-(--radius-card-inner) sm:bg-card sm:p-(--density-32) sm:shadow-surface-3">
              {children}
            </View>
            {aside}
          </View>
        </View>
        <View className="flex-row flex-wrap items-center justify-center gap-x-(--density-gap-20) px-(--density-16) py-(--density-12)">
          <Text variant="sm" tone="muted">
            © 2026 Acme Inc
          </Text>
          <View
            role="navigation"
            accessibilityLabel="Support"
            className="flex-row gap-(--density-gap-20)"
          >
            <TextLink
              tone="muted"
              className="text-(length:--type-sm-size)"
              onPress={() => onOpenURL(AUTH_LINKS.help)}
            >
              Help
            </TextLink>
            <TextLink
              tone="muted"
              className="text-(length:--type-sm-size)"
              onPress={() => onOpenURL(AUTH_LINKS.status)}
            >
              Status
            </TextLink>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** "New to Acme? Create an account", under the form. */
export function AuthAside({
  question,
  link,
  onPress,
}: {
  question: string
  link: string
  onPress: () => void
}) {
  return (
    <View className="flex-row flex-wrap items-center justify-center gap-x-1 py-(--density-16)">
      <Text tone="muted">{question}</Text>
      <TextLink onPress={onPress}>{link}</TextLink>
    </View>
  )
}

/** Your product's mark. Swap the icon for your logo. */
function AuthMark() {
  const iconSize = parseNumber(useCSSVariable("--density-icon-20"), 20)
  return (
    <View
      role="img"
      accessibilityLabel="Acme"
      className="size-(--density-40) items-center justify-center rounded-(--radius-control) bg-primary"
    >
      <TextStyle className="text-primary-foreground">
        <GalleryVerticalEndIcon size={iconSize} />
      </TextStyle>
    </View>
  )
}

export function AuthHeading({
  title,
  aside,
  children,
}: {
  title: string
  /** Sits on the mark's line, so it never moves what is under it. */
  aside?: React.ReactNode
  /** One line on a phone, about 45 characters, for the same reason. */
  children: React.ReactNode
}) {
  return (
    <View className="gap-(--density-gap-20)">
      <View className="flex-row items-center justify-between gap-(--density-16)">
        <AuthMark />
        {aside}
      </View>
      <View className="gap-(--density-4)">
        <Text variant="h1">{title}</Text>
        <Text tone="muted">{children}</Text>
      </View>
    </View>
  )
}
