// The keys a phone's keyboard doesn't have: a bar that stays on top of it
// while the code has focus. Its buttons run the editor's commands or type a
// character, and the keyboard stays open under them.

import * as React from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  IconProvider,
  IndentDecreaseIcon,
  IndentIncreaseIcon,
  KeyboardOffIcon,
  Redo2Icon,
  SearchIcon,
  Undo2Icon,
} from "@fabricator-ui/icons-react-native"
import { Portal } from "@rn-primitives/portal"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Platform, Pressable, ScrollView, View } from "react-native"
import {
  KeyboardStickyView,
  useKeyboardState,
} from "react-native-keyboard-controller"
import Animated, { useAnimatedStyle } from "react-native-reanimated"

import type { CodeEditorCommand } from "@/registry/fabricator/shared/lib/code-editor-types"
import { useBottomBarClaim } from "@/registry/native/lib/bottom-bar"
import { getTouchSlop } from "@/registry/native/lib/density-scale"
import { getEmphasisStroke } from "@/registry/native/lib/icon-stroke"
import { usePressScale } from "@/registry/native/lib/motion"
import { PortalScope, usePortalScope } from "@/registry/native/lib/portal-scope"
import { StateFill } from "@/registry/native/lib/press-wash"
import {
  CodeEditorContext,
  useCodeEditor,
  useCodeEditorOptions,
  useCodeEditorStore,
} from "@/registry/native/ui/code-editor-context"
import { DensityScope, useControlSize } from "@/registry/native/ui/density"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

// One cva each, so the build reaches both placeholders.
const keyTextVariants = cva("cn-code-editor-key-text")
const heldTextVariants = cva("cn-code-editor-key-text-held")

type CodeEditorKeyProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children" | "onPress"
> & {
  /** The command it runs. */
  command?: CodeEditorCommand
  /** What it types, when it runs no command. A bracket closes itself. */
  insert?: string
  /** Does something of the app's as well. */
  onPress?: () => void
  className?: string
  /** An icon or a character. Default: what it types. */
  children?: React.ReactNode
}

/** One key of the bar. */
function CodeEditorKey({
  command,
  insert,
  onPress,
  className,
  children = insert,
  accessibilityLabel = insert,
  ...props
}: CodeEditorKeyProps) {
  const { engine } = useCodeEditor()
  const press = usePressScale()
  const [isHeld, setIsHeld] = React.useState(false)
  const control = useControlSize("sm")
  // 40pt keys with 20pt icons at a phone's small control (36pt).
  const height = Math.round((control.height * 40) / 36)
  const iconSize = Math.round((control.height * 20) / 36)
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: press.scale.value }],
  }))
  return (
    <DensityScope density={control.density}>
      <TextStyle
        eases
        className={cn(
          keyTextVariants(),
          isHeld ? heldTextVariants() : undefined
        )}
      >
        <IconProvider
          strokeWidth={isHeld ? getEmphasisStroke(iconSize) : undefined}
          size={iconSize}
        >
          <AnimatedPressable
            data-slot="code-editor-key"
            role="button"
            accessibilityLabel={accessibilityLabel}
            hitSlop={getTouchSlop(height)}
            className={cn(
              "cn-code-editor-key flex-row items-center justify-center",
              className
            )}
            style={style}
            onPressIn={() => {
              press.onPressIn()
              setIsHeld(true)
            }}
            onPressOut={() => {
              press.onPressOut()
              setIsHeld(false)
            }}
            onPress={() => {
              if (command) engine?.run(command)
              else if (insert) engine?.insert(insert)
              onPress?.()
            }}
            {...props}
          >
            <StateFill isOn={isHeld} className="cn-code-editor-key-fill" />
            {renderTextChildren(children)}
          </AnimatedPressable>
        </IconProvider>
      </TextStyle>
    </DensityScope>
  )
}

/** What code is written with and a phone keeps two keyboards away. */
const CHARACTERS = [..."(){}[]<>=\"'`;:/\\|&!?_#$@*+-%~^"]

/** Undo, indent, move a line, find, then the characters: the bar's own keys. */
function CodeEditorKeys() {
  return (
    <>
      <CodeEditorKey command="indent" accessibilityLabel="Indent">
        <IndentIncreaseIcon />
      </CodeEditorKey>
      <CodeEditorKey command="outdent" accessibilityLabel="Outdent">
        <IndentDecreaseIcon />
      </CodeEditorKey>
      <CodeEditorKey command="undo" accessibilityLabel="Undo">
        <Undo2Icon />
      </CodeEditorKey>
      <CodeEditorKey command="redo" accessibilityLabel="Redo">
        <Redo2Icon />
      </CodeEditorKey>
      <CodeEditorKey command="find" accessibilityLabel="Find">
        <SearchIcon />
      </CodeEditorKey>
      <CodeEditorKey command="moveLineUp" accessibilityLabel="Move line up">
        <ArrowUpIcon />
      </CodeEditorKey>
      <CodeEditorKey command="moveLineDown" accessibilityLabel="Move line down">
        <ArrowDownIcon />
      </CodeEditorKey>
      {CHARACTERS.map((character) => (
        <CodeEditorKey key={character} insert={character} />
      ))}
    </>
  )
}

/** Room between a floating bar and the keyboard under it. */
const KEYBOARD_GAP = 8

/**
 * A bar of keys on top of the on-screen keyboard while the code has focus:
 * a floating capsule on iOS, docked to the keyboard on Android. Children, made
 * of CodeEditorKey, take the place of its own keys. Without it, iOS shows its
 * bar with Done.
 */
function CodeEditorKeyboardBar({
  className,
  children = <CodeEditorKeys />,
  onLayout,
  style,
  ...props
}: React.ComponentProps<typeof View>) {
  const store = useCodeEditorStore()
  const { setBarHeight } = useCodeEditorOptions()
  const { engine, isFocused, isReadOnly } = useCodeEditor()
  const scope = usePortalScope()
  const name = React.useId()
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible)
  const isActive = isFocused && isKeyboardVisible && !isReadOnly
  const isFloating = Platform.OS === "ios"
  useBottomBarClaim(isActive)
  // It covers nothing while it's away, as when find has the keyboard.
  React.useLayoutEffect(() => {
    if (!isActive) setBarHeight(0)
  }, [isActive, setBarHeight])
  React.useLayoutEffect(() => () => setBarHeight(null), [setBarHeight])
  if (!isActive) return null
  return (
    // A portal leaves the React tree, so the bar takes the editor along.
    <Portal name={name} hostName={scope.hostName}>
      <CodeEditorContext value={store}>
        <PortalScope {...scope}>
          <View
            pointerEvents="box-none"
            className="absolute inset-x-0 bottom-0"
          >
            <KeyboardStickyView
              offset={{ closed: 0, opened: isFloating ? -KEYBOARD_GAP : 0 }}
            >
              <View
                role="toolbar"
                aria-label="Code keys"
                data-slot="code-editor-keyboard-bar"
                data-floating={isFloating}
                className={cn(
                  "cn-code-editor-keyboard-bar flex-row items-center",
                  className
                )}
                onLayout={(event) => {
                  onLayout?.(event)
                  const { height } = event.nativeEvent.layout
                  setBarHeight(height + (isFloating ? 2 * KEYBOARD_GAP : 0))
                }}
                // Its keys are code, and in the order they are typed.
                style={[{ direction: "ltr" }, style]}
                {...props}
              >
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="always"
                  className="min-w-0 flex-1"
                >
                  <View className="cn-code-editor-keys flex-row items-center">
                    {children}
                  </View>
                </ScrollView>
                {/* The keys scroll; this one stays. */}
                <CodeEditorKey
                  accessibilityLabel="Hide keyboard"
                  onPress={() => engine?.blur()}
                >
                  <KeyboardOffIcon />
                </CodeEditorKey>
              </View>
            </KeyboardStickyView>
          </View>
        </PortalScope>
      </CodeEditorContext>
    </Portal>
  )
}

export { CodeEditorKey, CodeEditorKeyboardBar, CodeEditorKeys }
export type { CodeEditorKeyProps }
