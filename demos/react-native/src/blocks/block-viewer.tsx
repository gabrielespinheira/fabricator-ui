// One block, run as the app: it takes the whole screen in place of the demo's
// shell, with its own toasts, and the bubble as the way back.
import * as React from "react"
import { BackHandler, View } from "react-native"

import { getBlockTheme } from "@/lib/block-gallery"
import { toast, Toaster } from "@/registry/native/ui/sonner"

import { ScreenBoundary } from "../screen-boundary"
import { useThemeSettings } from "../theme"
import { BlockBubble } from "./block-bubble"
import {
  type BlockScreenProps,
  getBlockScreen,
  getPageBlock,
} from "./block-screens"
import { getBlockTitle } from "./catalog"

/** Loads the screen inside the boundary, so a module that throws stays here. */
function BlockScreenHost({
  name,
  ...props
}: BlockScreenProps & { name: string }) {
  const Screen = getBlockScreen(name)
  return <Screen {...props} />
}

export function BlockViewer({
  name,
  onBack,
  onOpenBlock,
}: {
  name: string
  onBack: () => void
  onOpenBlock: (name: string) => void
}) {
  const [restartKey, setRestartKey] = React.useState(0)
  const [isListening, setIsListening] = React.useState(false)
  const { setBlockTheme } = useThemeSettings()
  const suggestedTheme = getBlockTheme(name)
  const [isSuggested, setIsSuggested] = React.useState(true)
  const shownTheme = isSuggested ? suggestedTheme : undefined
  const onBackRef = React.useRef(onBack)
  onBackRef.current = onBack

  // Android back runs the newest listener first, and a parent's effects run
  // after its children's. Listening before the block mounts lets the block's
  // own back (a thread to its list, a sheet closing) win, and this one leave.
  React.useLayoutEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onBackRef.current()
        return true
      }
    )
    setIsListening(true)
    return () => subscription.remove()
  }, [])

  React.useLayoutEffect(() => {
    setBlockTheme(shownTheme)
    return () => setBlockTheme(undefined)
  }, [setBlockTheme, shownTheme])

  const openPage = (href: string) => {
    const block = getPageBlock(href)
    if (block) return onOpenBlock(block)
    toast(`${href} opens here.`)
  }

  return (
    <View className="flex-1 bg-background">
      {isListening ? (
        <ScreenBoundary key={`${name}:${restartKey}`}>
          <BlockScreenHost
            name={name}
            onSignOut={onBack}
            onBack={onBack}
            onNavigate={openPage}
          />
        </ScreenBoundary>
      ) : null}
      <Toaster />
      <BlockBubble
        title={getBlockTitle(name)}
        onBack={onBack}
        onRestart={() => setRestartKey((key) => key + 1)}
        suggestedTheme={
          suggestedTheme
            ? { isOn: isSuggested, onChange: setIsSuggested }
            : undefined
        }
      />
    </View>
  )
}
