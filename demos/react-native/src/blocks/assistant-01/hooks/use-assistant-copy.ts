// The website's useAssistantCopy, with the same API, for React Native: the
// clipboard is expo-clipboard's. The website's button turns into "Copied",
// which a screen reader hears on the web; here the change of label isn't
// read out, so the copy is announced.
import * as React from "react"
import * as Clipboard from "expo-clipboard"
import { AccessibilityInfo } from "react-native"

const COPIED_MS = 2000

/** Copies text, and remembers that it did for as long as the check shows. */
export function useAssistantCopy() {
  const [isCopied, setCopied] = React.useState(false)

  React.useEffect(() => {
    if (!isCopied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [isCopied])

  const copy = (text: string) => {
    void Clipboard.setStringAsync(text).then(() => {
      setCopied(true)
      AccessibilityInfo.announceForAccessibility("Copied")
    })
  }

  return { isCopied, copy }
}
