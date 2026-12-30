import * as React from "react"
import { cn } from "cn"
import { Pressable, ScrollView, TextInput, View } from "react-native"

import { useIdeContext } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide"
import type { IdeLine } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-commands"
import { Spinner } from "@/registry/native/ui/spinner"
import { Text } from "@/registry/native/ui/text"

const TONES: Record<NonNullable<IdeLine["tone"]>, string> = {
  success: "text-success-text",
  danger: "text-destructive-text",
  muted: "text-muted-foreground",
}

/** A shell in the project. It answers from the same files as the editors. */
export function IdeTerminal() {
  const { entries, project, runLine } = useIdeContext()
  const inputRef = React.useRef<React.ComponentRef<typeof TextInput>>(null)
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [input, setInput] = React.useState("")
  // What a command said is what to read next, and the prompt stays in sight as
  // the keyboard comes and goes.
  const scrollToEnd = () => scrollRef.current?.scrollToEnd({ animated: false })

  return (
    <ScrollView
      ref={scrollRef}
      keyboardShouldPersistTaps="handled"
      className="min-h-0 flex-1"
      contentContainerClassName="grow"
      onLayout={scrollToEnd}
      onContentSizeChange={scrollToEnd}
    >
      {/* Anywhere in a terminal types into it. */}
      <Pressable
        accessible={false}
        onPress={() => inputRef.current?.focus()}
        className="grow px-(--density-16) pb-(--density-12)"
      >
        {entries.map(({ id, command, lines }) => (
          <View key={id} className="pb-(--density-8)">
            <Code>
              <Prompt />
              {command}
            </Code>
            {lines ? (
              lines.map((line, index) => <Line key={index} {...line} />)
            ) : (
              <Spinner size={12} />
            )}
          </View>
        ))}
        <View className="flex-row items-center">
          <Code>
            <Prompt branch={project?.branch} />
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
              if (nativeEvent.text.trim()) void runLine(nativeEvent.text)
              setInput("")
            }}
          />
        </View>
      </Pressable>
    </ScrollView>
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

function Prompt({ branch }: { branch?: string }) {
  return (
    <>
      {branch ? (
        <Code className="text-muted-foreground">{`${branch} `}</Code>
      ) : null}
      <Code className="text-success-text">{"❯ "}</Code>
    </>
  )
}

function Line({ text, tone, mark }: IdeLine) {
  return (
    <Code className={cn(!mark && tone && TONES[tone])}>
      {mark ? (
        <Code className={cn(tone && TONES[tone])}>{`${mark} `}</Code>
      ) : null}
      {text}
    </Code>
  )
}
