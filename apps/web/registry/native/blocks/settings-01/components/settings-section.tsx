// A card of settings about one subject, the quiet word beside a setting
// while it saves, and one setting's row: the website's settings-section.
import * as React from "react"
import { CheckIcon } from "@fabricator-ui/icons-react-native"
import { type ScrollView, View } from "react-native"
import { useCSSVariable } from "uniwind"

import type { SaveStatus } from "@/registry/native/blocks/settings-01/hooks/use-workspace-settings"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/registry/native/ui/field"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text, TextStyle } from "@/registry/native/ui/text"

/**
 * On a phone a section is a page of its own, whose title already names it:
 * there its card keeps the fields and drops the header.
 */
export const SettingsPageContext = React.createContext(false)

/** The page's scroller, so a field can keep its message above the keyboard. */
export const SettingsScrollContext =
  React.createContext<React.RefObject<React.ComponentRef<
    typeof ScrollView
  > | null> | null>(null)

// iOS scrolls a focused text field just above the keyboard, which leaves its
// message (an error, a suggestion) under it. Keyboard metrics arrive a moment
// after focus, so the field asks again once the keyboard is up.
const KEYBOARD_SETTLE = 300

/**
 * Keeps a whole field, message included, above the keyboard: call `keep` when
 * its input focuses and when its message changes.
 */
export function useKeepInView() {
  const scroll = React.use(SettingsScrollContext)
  const ref = React.useRef<React.ComponentRef<typeof View>>(null)
  const gap = parseNumber(useCSSVariable("--density-16"), 16)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )
  React.useEffect(() => () => clearTimeout(timer.current), [])
  const keep = React.useCallback(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      const field = ref.current
      if (field)
        scroll?.current?.scrollResponderScrollNativeHandleToKeyboard(
          field,
          gap,
          true
        )
    }, KEYBOARD_SETTLE)
  }, [gap, scroll])
  return { ref, keep }
}

/** A card of settings about one subject. */
export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  const isPage = React.use(SettingsPageContext)
  return (
    <Card>
      {isPage ? null : (
        <CardHeader>
          <CardTitle role="heading">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      )}
      <CardContent>
        <FieldGroup>{children}</FieldGroup>
      </CardContent>
    </Card>
  )
}

/** The quiet word beside a setting while it saves, and once it has. */
export function SettingsSaveMark({ status }: { status?: SaveStatus }) {
  const iconSize = parseNumber(useCSSVariable("--density-icon-14"), 14)
  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row items-center gap-(--density-4)"
    >
      {status === "saving" ? (
        <>
          <Spinner size={iconSize} aria-label="" />
          <Text variant="sm" tone="muted">
            Saving
          </Text>
        </>
      ) : null}
      {status === "saved" ? (
        <>
          <TextStyle className="text-success-mark">
            <CheckIcon size={iconSize} aria-hidden />
          </TextStyle>
          <Text variant="sm" tone="muted">
            Saved
          </Text>
        </>
      ) : null}
      {status === "failed" ? (
        <Text variant="sm" tone="destructive">
          Not saved
        </Text>
      ) : null}
    </View>
  )
}

/** A setting's name with its save mark beside it. */
export function SettingsTitle({
  title,
  status,
}: {
  title: string
  status?: SaveStatus
}) {
  return (
    <View className="flex-row flex-wrap items-center gap-x-(--density-8)">
      <FieldTitle>{title}</FieldTitle>
      <SettingsSaveMark status={status} />
    </View>
  )
}

/**
 * One setting: its name and effect at the start, its control at the end.
 * `inline` controls (a switch, a swatch, a button) stay beside their label on
 * phones; the others stack under it, and stand beside it from the website's
 * `sm` width, as a phone in landscape and an iPad have.
 */
export function SettingsRow({
  title,
  description,
  status,
  isInline = false,
  children,
}: {
  title: string
  description: React.ReactNode
  status?: SaveStatus
  isInline?: boolean
  children: React.ReactNode
}) {
  return (
    <Field orientation={isInline ? "horizontal" : "responsive"}>
      <FieldContent>
        <SettingsTitle title={title} status={status} />
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
      {isInline ? (
        <View className="shrink-0 flex-row items-center gap-(--density-8)">
          {children}
        </View>
      ) : (
        <View className="shrink-0 sm:w-64">{children}</View>
      )}
    </Field>
  )
}
