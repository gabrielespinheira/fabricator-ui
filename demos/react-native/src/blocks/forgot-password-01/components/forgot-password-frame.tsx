// The page sign in, sign up and the password reset share, as on the website:
// the mark and a way to the other page on top, one 416pt column, and the
// footer. The column starts a share of the screen's height down on a tablet
// and at the top on a phone, clear of the keyboard.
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

import { toast } from "@/registry/native/ui/sonner"
import { Text, TextStyle } from "@/registry/native/ui/text"

/** The website's `sm:` breakpoint, where the column moves down the page. */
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

const showHelp = () => toast("Help opens here.")
const showStatus = () => toast("Acme's status page opens here.")
const showHome = () => toast("Acme's home page opens here.")

export function ForgotPasswordFrame({
  aside,
  children,
}: {
  /**
   * The header's other end: the way to sign in. Left out at the end, where the
   * page's own button leads there.
   */
  aside?: React.ReactNode
  children: React.ReactNode
}) {
  const { width, height } = useWindowDimensions()
  const isWide = width >= WIDE
  // The website's clamp(24px, 14svh, 12rem).
  const top = isWide ? Math.min(192, Math.max(24, height * 0.14)) : undefined

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-surface-0"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow pt-safe pb-safe px-safe"
      >
        <View className="flex-row items-center justify-between gap-(--density-16) p-(--density-16) sm:px-(--density-24)">
          <Pressable
            role="link"
            accessibilityLabel="Acme home"
            hitSlop={6}
            onPress={showHome}
            className="flex-row items-center gap-(--density-8) active:opacity-70"
          >
            <View className="size-(--density-32) items-center justify-center rounded-(--radius-control) bg-primary">
              <TextStyle className="text-primary-foreground">
                <GalleryVerticalEndIcon />
              </TextStyle>
            </View>
            <Text variant="lg" weight="semibold">
              Acme
            </Text>
          </Pressable>
          {aside}
        </View>
        <View
          className="mx-auto w-full max-w-104 flex-1 gap-(--density-24) px-(--density-16) pt-(--density-20) pb-(--density-24)"
          style={top === undefined ? undefined : { paddingTop: top }}
        >
          {children}
        </View>
        <View className="flex-row items-center justify-between gap-(--density-16) px-(--density-16) py-(--density-8) sm:px-(--density-24)">
          <Text variant="sm" tone="muted">
            © 2026 Acme Inc
          </Text>
          <View
            role="navigation"
            accessibilityLabel="Support"
            className="flex-row gap-(--density-20)"
          >
            <TextLink
              tone="muted"
              className="text-(length:--type-sm-size)"
              onPress={showHelp}
            >
              Help
            </TextLink>
            <TextLink
              tone="muted"
              className="text-(length:--type-sm-size)"
              onPress={showStatus}
            >
              Status
            </TextLink>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/** "Remembered it? Sign in", the question only where it fits. */
export function ForgotPasswordAside({
  question,
  link,
  onPress,
}: {
  question: string
  link: string
  onPress: () => void
}) {
  const { width } = useWindowDimensions()
  return (
    <View className="flex-row items-center gap-1">
      {width >= WIDE ? <Text tone="muted">{question}</Text> : null}
      <TextLink onPress={onPress}>{link}</TextLink>
    </View>
  )
}

export function ForgotPasswordHeading({
  title,
  aside,
  children,
}: {
  title: string
  /** Sits on the title's line, so it never moves what is under it. */
  aside?: React.ReactNode
  /** One line on a phone, about 45 characters, for the same reason. */
  children: React.ReactNode
}) {
  return (
    <View className="gap-(--density-4) pb-(--density-8)">
      <View className="flex-row items-baseline justify-between gap-(--density-16)">
        <Text variant="h1" className="shrink">
          {title}
        </Text>
        {aside}
      </View>
      {/* The website's 15px, the base size here. */}
      <Text tone="muted">{children}</Text>
    </View>
  )
}
