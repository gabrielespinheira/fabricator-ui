import * as React from "react"
import { cn } from "cn"
import { Pressable, ScrollView, TextInput, View } from "react-native"

import { useSaasQuery } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas"
import { type SaasTerminalState } from "@/registry/bases/__base__/blocks/saas-01/hooks/use-saas-terminal"
import {
  TERMINAL_PATH,
  type TerminalLine,
  TEST_COMMAND,
} from "@/registry/bases/__base__/blocks/saas-01/lib/saas-commands"
import { saasIcons } from "@/registry/native/blocks/saas-01/components/saas-icons"
import { SaasWaiting } from "@/registry/native/blocks/saas-01/components/saas-loading"
import { SaasIconButton } from "@/registry/native/blocks/saas-01/components/saas-parts"
import { Skeleton } from "@/registry/native/ui/skeleton"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

const TONES: Record<NonNullable<TerminalLine["tone"]>, string> = {
  success: "text-success-text",
  danger: "text-destructive-text",
  muted: "text-muted-foreground",
}

/** A shell in the repository. Every save runs the tests in it. */
export function SaasTerminal({
  terminal: { entries, branch, run },
  onClose,
}: {
  terminal: SaasTerminalState
  onClose: () => void
}) {
  const { isLoading } = useSaasQuery("files")
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [input, setInput] = React.useState("")
  const isRunning = entries.some(({ lines }) => lines === undefined)

  return (
    <View
      accessibilityLabel="Terminal"
      pointerEvents={isLoading ? "none" : "auto"}
      className="min-h-0 flex-1"
    >
      <View className="h-(--density-40) shrink-0 flex-row items-center gap-(--density-gap-8) ps-(--density-16) pe-(--density-8)">
        {saasIcons.terminal}
        <Text role="heading" aria-level={2} weight="medium">
          Terminal
        </Text>
        <Text tone="muted" numberOfLines={1} className="min-w-0 flex-1">
          {TERMINAL_PATH}
        </Text>
        <View className="shrink-0 flex-row items-center gap-(--density-2)">
          <SaasIconButton
            label="Run tests"
            disabled={isRunning}
            onPress={() => run(TEST_COMMAND)}
          >
            {saasIcons.play}
          </SaasIconButton>
          <SaasIconButton label="Clear terminal" onPress={() => run("clear")}>
            {saasIcons.trash}
          </SaasIconButton>
          <SaasIconButton label="Close terminal" onPress={onClose}>
            {saasIcons.close}
          </SaasIconButton>
        </View>
      </View>
      {isLoading ? (
        <SaasWaiting className="min-h-0 flex-1 px-(--density-16) pb-(--density-16)">
          <Skeleton className="flex-1" />
        </SaasWaiting>
      ) : (
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          className="min-h-0 flex-1"
          contentContainerClassName="grow"
          // The prompt stays in sight as the keyboard comes and goes.
          onLayout={() => scrollRef.current?.scrollToEnd({ animated: false })}
          // What a command said is what to read next.
          onContentSizeChange={() =>
            scrollRef.current?.scrollToEnd({ animated: false })
          }
        >
          {/* Anywhere in a terminal types into it. */}
          <Pressable
            accessible={false}
            onPress={() => inputRef.current?.focus()}
            className="grow px-(--density-16) pb-(--density-12)"
          >
            {entries.map(({ id, command, lines, branch: at }) => (
              <View key={id} className="pb-(--density-8)">
                <Code>
                  <Prompt branch={at} />
                  {command}
                </Code>
                {lines ? (
                  lines.map((line, index) => <Line key={index} {...line} />)
                ) : (
                  <View className="flex-row items-center gap-(--density-6)">
                    <Spinner size={12} />
                    <Code className="text-muted-foreground">
                      Running 212 tests
                    </Code>
                  </View>
                )}
              </View>
            ))}
            <View className="flex-row items-center">
              <Code>
                <Prompt branch={branch} />
              </Code>
              <TextInput
                ref={inputRef}
                accessibilityLabel="Command"
                placeholder="Type help"
                placeholderTextColorClassName="accent-muted-foreground"
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect={false}
                spellCheck={false}
                returnKeyType="send"
                submitBehavior="submit"
                // iOS hands a field the last one's line and tracking, so it says its own.
                className="h-(--type-code-leading) min-w-0 flex-1 p-0 text-start font-mono text-(length:--type-code-size) tracking-normal text-foreground"
                value={input}
                onChangeText={setInput}
                onSubmitEditing={({ nativeEvent }) => {
                  run(nativeEvent.text)
                  setInput("")
                }}
              />
            </View>
          </Pressable>
        </ScrollView>
      )}
    </View>
  )
}

function Code({ className, ...props }: React.ComponentProps<typeof Text>) {
  return (
    <Text
      className={cn(
        "font-mono text-(length:--type-code-size) leading-(--type-code-leading)",
        className
      )}
      {...props}
    />
  )
}

function Prompt({ branch }: { branch: string }) {
  return (
    <>
      <Code className="text-muted-foreground">{branch}</Code>
      <Code className="text-success-text">{" ❯ "}</Code>
    </>
  )
}

function Line({ text, tone, mark }: TerminalLine) {
  return (
    <Code className={cn(!mark && tone && TONES[tone])}>
      {mark ? (
        <Code className={cn(tone && TONES[tone])}>{`${mark} `}</Code>
      ) : null}
      {text}
    </Code>
  )
}
