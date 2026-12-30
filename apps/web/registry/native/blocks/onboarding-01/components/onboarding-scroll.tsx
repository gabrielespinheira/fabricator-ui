import * as React from "react"
import { Keyboard, ScrollView, TextInput, type View } from "react-native"

// What stays between a field you type in and the edge above the keyboard: room
// for the line below it, which can say what's wrong and hold a button.
const FIELD_GAP = 64

/** The question's page: a new one starts at its top, and typing stays in view. */
export function OnboardingScroll({
  page,
  ...props
}: Omit<
  React.ComponentProps<typeof ScrollView>,
  "ref" | "onLayout" | "onScroll"
> & {
  /** What is on it. */
  page: string
}) {
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const contentRef = React.useRef<React.ComponentRef<typeof View>>(null)
  const height = React.useRef(0)
  const offset = React.useRef(0)

  React.useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [page])

  // iOS drops a scroll that starts before the keyboard is up.
  React.useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", () => {
      const field = TextInput.State.currentlyFocusedInput()
      if (!field || !contentRef.current) return
      field.measureLayout(
        contentRef.current,
        (_x, top, _width, fieldHeight) => {
          const end = top + fieldHeight + FIELD_GAP - height.current
          if (end > offset.current) scrollRef.current?.scrollTo({ y: end })
        },
        // A field in a dialog isn't on this page.
        () => {}
      )
    })
    return () => subscription.remove()
  }, [])

  return (
    <ScrollView
      ref={scrollRef}
      innerViewRef={contentRef}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={16}
      onLayout={(event) => {
        height.current = event.nativeEvent.layout.height
      }}
      onScroll={(event) => {
        offset.current = event.nativeEvent.contentOffset.y
      }}
      {...props}
    />
  )
}
