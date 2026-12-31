// The code itself: the page the website's Code Editor runs in, under a first
// paint of the file's first lines. CodeEditorContent is this with the file
// alone and CodeEditorDiff is this with the version before it.

import * as React from "react"
import { cn } from "cn"
import {
  codegenNativeCommands,
  Dimensions,
  I18nManager,
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import { useKeyboardState } from "react-native-keyboard-controller"
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from "react-native-webview"
import { useCSSVariable, useUniwind } from "uniwind"

import {
  countLines,
  getPreviewLines,
  type ResolvedCodeEditorSettings,
  toEditedText,
} from "@/registry/fabricator/shared/lib/code-editor-model"
import type { CodeDiffView } from "@/registry/fabricator/shared/lib/code-editor-types"
import {
  highlightCode,
  type SyntaxToken,
} from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import { useTrackedSelector } from "@/registry/fabricator/shared/lib/tracked-store"
import { getThemeAttributes } from "@/registry/fabricator/theme"
import {
  getAppliedLook,
  subscribeToLook,
} from "@/registry/native/lib/apply-look"
import type {
  CodeEditorMessage,
  CodePageLook,
  CodePageOptions,
  CodePagePart,
} from "@/registry/native/lib/code-editor-messages"
import {
  type CodePage,
  createCodePage,
} from "@/registry/native/lib/code-editor-page"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import {
  type CodeEditorParts,
  CodeEditorPartsContext,
  type CodePageFile,
  useCodeEditorOptions,
  useCodeEditorStore,
} from "@/registry/native/ui/code-editor-context"
import { SyntaxHighlightTokens } from "@/registry/native/ui/syntax-highlight"
import { Text, TextStyle } from "@/registry/native/ui/text"

type FrameHandle = {
  injectJavaScript: (script: string) => void
  requestFocus: () => void
}

// react-native-webview 14 types its class as `WebViewProps & P` with
// `P = undefined`, which TypeScript reads as no props at all.
const Frame = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<FrameHandle> }
>

function useLatest<Value>(value: Value) {
  const latest = React.useRef(value)
  React.useLayoutEffect(() => {
    latest.current = value
  })
  return latest
}

// MARK: The theme

/** The app's theme for the page: the tokens it reads, with their values here. */
function usePageLook(
  tokens: string[],
  surface: string | undefined
): CodePageLook {
  const { theme: scheme } = useUniwind()
  const look = React.useSyncExternalStore(
    subscribeToLook,
    getAppliedLook,
    getAppliedLook
  )
  const values = useCSSVariable(tokens)
  const key = JSON.stringify(values)
  return React.useMemo(() => {
    const variables: Record<string, string> = {}
    const read = new Map(tokens.map((token, index) => [token, values[index]]))
    for (const [token, value] of read) {
      if (typeof value === "string") variables[token] = value
      if (typeof value !== "number") continue
      // A line's height is points here and a share of the size on the web.
      const size = read.get(token.replace(/-leading$/, "-size"))
      variables[token] =
        token.endsWith("-leading") && typeof size === "number"
          ? `${value / size}`
          : `${value}px`
    }
    if (surface) variables["--code-editor-surface"] = surface
    return {
      variables,
      // Sizes, corners and colours are in the tokens.
      motion: getThemeAttributes(look)["data-motion"] ?? null,
      isDark: scheme === "dark",
      isRtl: I18nManager.isRTL,
    }
    // `key` stands for the values, a new array each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tokens, surface, look, scheme])
}

// MARK: The page

type CodePageFrameProps = {
  file: CodePageFile
  options: CodePageOptions
  label: string
  parts: PartsRegistry
  onHeight: (height: number) => void
}

function CodePageFrame({
  file,
  options,
  label,
  parts,
  onHeight,
}: CodePageFrameProps) {
  const { html, tokens } = file
  const { document, diagnostics, surface, barHeight } = useCodeEditorOptions()
  const { set, host } = useCodeEditorStore()
  const frameRef = React.useRef<FrameHandle>(null)
  const [page, setPage] = React.useState<CodePage | null>(null)
  const [lives, countLife] = React.useReducer((count: number) => count + 1, 0)
  const look = usePageLook(tokens, surface)
  const latest = useLatest({ diagnostics, onHeight })

  React.useLayoutEffect(() => {
    const created = createCodePage({
      post: (message) =>
        frameRef.current?.injectJavaScript(
          `receiveFromApp(${JSON.stringify(message)});true`
        ),
      set,
      setHeight: (height) => latest.current.onHeight(height),
      takeFocus: () => frameRef.current?.requestFocus(),
      save: () => host.save(),
      openCommands: () => host.openCommands(),
      call: parts.call,
      fix: (diagnostic, action) =>
        latest.current.diagnostics?.[diagnostic]?.actions?.[action]?.run(),
    })
    setPage(created)
    return () => {
      created.lose()
      setPage(null)
    }
  }, [set, host, parts, latest])

  // The parts and the look first: the file opens with them.
  React.useLayoutEffect(
    () => (page ? parts.connect(page.setParts) : undefined),
    [page, parts]
  )
  React.useLayoutEffect(() => page?.setLook(look), [page, look])
  React.useLayoutEffect(() => {
    if (page && document) page.update(document, options)
  }, [page, document, options])
  const viewRef = React.useRef<HostElement>(null)
  const remeasure = useKeyboardInset(viewRef, page)

  const source = React.useMemo(() => ({ html }), [html])
  const onMessage = React.useCallback(
    (event: WebViewMessageEvent) => {
      const message: CodeEditorMessage = JSON.parse(event.nativeEvent.data)
      page?.receive(message)
    },
    [page]
  )
  // The system takes a page away to save memory. One made from a string can't
  // load again, so another takes its place, where this one was.
  const startOver = React.useCallback(() => {
    page?.lose()
    countLife()
  }, [page])
  // Its first message would find nobody.
  if (!page) return null
  return (
    <View ref={viewRef} onLayout={remeasure} className="absolute inset-0">
      <WholePage>
        <Frame
          key={lives}
          ref={frameRef}
          accessibilityLabel={label}
          source={source}
          originWhitelist={["about:*"]}
          // The page never navigates away.
          onShouldStartLoadWithRequest={({ url }) => url.startsWith("about:")}
          javaScriptCanOpenWindowsAutomatically={false}
          setSupportMultipleWindows={false}
          onMessage={onMessage}
          onContentProcessDidTerminate={startOver}
          onRenderProcessGone={startOver}
          // The code scrolls inside the page, by its own rules.
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          nestedScrollEnabled
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          // The app can focus the code, and iOS opens the keyboard for it.
          keyboardDisplayRequiresUserAction={false}
          hideKeyboardAccessoryView={barHeight !== null}
          // The page takes its sizes from the theme.
          textZoom={100}
          incognito
          webviewDebuggingEnabled={__DEV__}
          style={{ flex: 1, backgroundColor: "transparent" }}
          containerStyle={{ flex: 1, backgroundColor: "transparent" }}
        />
      </WholePage>
    </View>
  )
}

/**
 * iOS draws only what a page's nearest scroll view shows of it, and looks again
 * when that one scrolls: a page that a shorter neighbour lets into sight stays
 * blank. One that never scrolls, for the page alone, always shows all of it.
 */
function WholePage({ children }: React.PropsWithChildren) {
  if (Platform.OS !== "ios") return children
  return (
    <ScrollView
      scrollEnabled={false}
      keyboardShouldPersistTaps="always"
      contentContainerClassName="flex-1"
    >
      {children}
    </ScrollView>
  )
}

// MARK: The keyboard

type HostElement = React.ComponentRef<typeof View>

const ScrollCommands = codegenNativeCommands<{
  scrollTo: (
    view: HostElement,
    x: number,
    y: number,
    isAnimated: boolean
  ) => void
}>({ supportedCommands: ["scrollTo"] })

/** The scroll view of the app's that an element is in, which scrolls up and down. */
function getScrollView(element: HostElement) {
  let parent = element.parentElement
  while (parent) {
    const { tagName, scrollHeight, clientHeight } = parent
    if (/ScrollView$/.test(tagName) && scrollHeight > clientHeight) {
      return parent as HostElement
    }
    parent = parent.parentElement
  }
  return null
}

/** How much of the code to keep in sight after the caret's line. */
const LINES_AFTER = 96

/**
 * Keeps the caret out from under the keyboard and our bar on it: the app
 * scrolls its own fields into sight, and to it this is a web view. What they
 * still cover of the page, the page is told. A screen that makes its own room
 * for the keyboard resizes the page after it, so the page's onLayout asks again.
 */
function useKeyboardInset(
  ref: React.RefObject<HostElement | null>,
  page: CodePage | null
) {
  const { barHeight } = useCodeEditorOptions()
  const { store } = useCodeEditorStore()
  const isFocused = useTrackedSelector(store, (state) => state.isFocused)
  const keyboard = useKeyboardState((state) =>
    state.isVisible ? state.height : 0
  )
  const placeRef = React.useRef<(() => void) | null>(null)
  React.useEffect(() => {
    if (!page) return
    let isCurrent = true
    const place = async () => {
      const element = ref.current
      if (keyboard === 0 || !element) {
        page.setInset(0)
        return
      }
      const caret = isFocused ? await page.locate() : null
      if (!isCurrent) return
      const { top, bottom } = element.getBoundingClientRect()
      const { height: screen } = Dimensions.get("window")
      const end = screen - keyboard - (barHeight ?? 0)
      const wanted = caret && Math.min(bottom, top + caret + LINES_AFTER)
      const covered = wanted ? Math.max(0, wanted - end) : 0
      const scroller = covered > 0 ? getScrollView(element) : null
      if (scroller) {
        const y = scroller.scrollTop + covered
        ScrollCommands.scrollTo(scroller, 0, y, true)
      }
      const left = bottom - (scroller ? covered : 0) - end
      page.setInset(Math.max(0, Math.round(left)))
    }
    void place()
    placeRef.current = keyboard === 0 ? null : () => void place()
    return () => {
      isCurrent = false
      placeRef.current = null
    }
  }, [page, ref, keyboard, barHeight, isFocused])
  return React.useCallback(() => placeRef.current?.(), [])
}

// MARK: The parts it holds

/** What the parts inside the code have put on the page, and what runs their functions. */
function createPartsRegistry() {
  const parts = new Map<
    string,
    { part: CodePagePart; getCall: Parameters<CodeEditorParts["set"]>[1] }
  >()
  let listener: ((parts: readonly CodePagePart[]) => void) | null = null
  let isTold = true
  const tell = () => {
    if (!isTold) return
    isTold = false
    // Fifty marks that mount together go over together.
    queueMicrotask(() => {
      isTold = true
      listener?.([...parts.values()].map(({ part }) => part))
    })
  }
  return {
    set: (part, getCall) => {
      parts.set(part.id, { part, getCall })
      tell()
    },
    remove: (id) => {
      parts.delete(id)
      tell()
    },
    call: (id: string, name: string, given: unknown) =>
      parts.get(id)?.getCall(name)?.(given),
    connect: (next: (parts: readonly CodePagePart[]) => void) => {
      listener = next
      next([...parts.values()].map(({ part }) => part))
      return () => {
        listener = null
      }
    },
  } satisfies CodeEditorParts & Record<string, unknown>
}

type PartsRegistry = ReturnType<typeof createPartsRegistry>

// MARK: The first paint

/** The type the code is in: the settings' own, else the theme's. */
function useCodeType(settings: ResolvedCodeEditorSettings) {
  const [size, leadingValue] = useCSSVariable([
    "--type-code-size",
    "--type-code-leading",
  ])
  const themeSize = parseNumber(size, 15)
  const themeLeading = parseNumber(leadingValue, 26)
  const { fontSize = themeSize, lineHeight, letterSpacing } = settings
  // As getCodeEditorFont works it out for the page.
  const leading =
    lineHeight === undefined
      ? Math.round((fontSize * themeLeading) / themeSize)
      : lineHeight >= 8
        ? lineHeight
        : Math.max(8, Math.round(fontSize * (lineHeight || 1.5)))
  return { fontSize, lineHeight: leading, letterSpacing }
}

/** A character's width in the code font, as a share of the size. */
const CODE_ADVANCE = 0.6

/** The start of a line that doesn't wrap: a text cut by its box draws its last characters over each other. */
function cutTokens(tokens: readonly SyntaxToken[], columns: number) {
  let left = columns
  return tokens.flatMap((token) => {
    if (left <= 0) return []
    const content = token.content.slice(0, left)
    left -= content.length
    return [{ ...token, content }]
  })
}

/**
 * The file's first lines where the page will draw them, for the moment it
 * takes to load. Nothing here takes a press.
 */
function CodeEditorPreview({
  text,
  settings,
  showLineNumbers,
}: {
  text: string
  settings: ResolvedCodeEditorSettings
  showLineNumbers: boolean
}) {
  const { language } = useCodeEditorOptions()
  const type = useCodeType(settings)
  const lines = React.useMemo(() => {
    const first = getPreviewLines(toEditedText(text))
    const read = highlightCode(first.join("\n"), language)
    // It drops a last blank line, which the page draws.
    return first.map((_, index) => read[index]?.tokens ?? [])
  }, [text, language])
  const digits = Math.max(2, String(countLines(text)).length)
  const hasNumbers = settings.lineNumbers !== "off"
  const { width } = useWindowDimensions()
  const isWrapped = settings.wordWrap !== "off"
  const columns = Math.floor(
    width / (type.fontSize * CODE_ADVANCE + (type.letterSpacing ?? 0))
  )
  return (
    <TextStyle className="cn-code-editor-type">
      <View
        data-slot="code-editor-preview"
        pointerEvents="none"
        aria-hidden
        importantForAccessibility="no-hide-descendants"
        className="cn-code-editor-preview absolute inset-0 overflow-hidden"
        // Code reads left to right in every app.
        style={{ direction: "ltr" }}
      >
        {lines.map((line, index) => (
          <View
            key={index}
            className="flex-row"
            style={
              isWrapped
                ? { minHeight: type.lineHeight }
                : { height: type.lineHeight }
            }
          >
            {showLineNumbers ? (
              <Text
                style={type}
                data-fold={settings.folding}
                data-numbers={hasNumbers}
                className="cn-code-editor-gutter shrink-0"
              >
                {/* As wide as the last number: digits and spaces match in a
                    mono font. */}
                {hasNumbers ? String(index + 1).padStart(digits, "\u00a0") : ""}
              </Text>
            ) : null}
            <View className="min-w-0 flex-1 overflow-hidden">
              <Text
                data-numbered={showLineNumbers}
                className="cn-code-editor-line"
                // Wider than what it holds: Android measures a character a
                // little wider, and would drop the last word to a second row.
                style={
                  isWrapped
                    ? type
                    : { ...type, width: width + 2 * type.fontSize }
                }
              >
                <SyntaxHighlightTokens
                  tokens={isWrapped ? line : cutTokens(line, columns)}
                />
              </Text>
            </View>
          </View>
        ))}
      </View>
    </TextStyle>
  )
}

// MARK: The part

type CodeEditorContentProps = React.ComponentProps<typeof View> & {
  showLineNumbers?: boolean
  placeholder?: string
}

/** The code and what goes over it: the file alone, or against another version. */
function CodeEditorSurface({
  className,
  children,
  showLineNumbers = true,
  placeholder,
  "aria-label": label = "Code",
  diff = null,
  style,
  ...props
}: CodeEditorContentProps & {
  diff?: { view: CodeDiffView; collapseUnchanged: boolean } | null
}) {
  const given = useCodeEditorOptions()
  const { store } = useCodeEditorStore()
  const isReady = useTrackedSelector(
    store,
    ({ engine, document }) => engine !== null && engine.document === document
  )
  const [parts] = React.useState(createPartsRegistry)
  const { height: screen } = useWindowDimensions()
  const { lineHeight } = useCodeType(given.settings)
  const [inset] = useCSSVariable(["--density-12"])
  const [height, setHeight] = React.useState(() => {
    const count =
      given.document?.lineCount ?? countLines(toEditedText(given.text))
    return count * lineHeight + 2 * parseNumber(inset, 12)
  })
  const { pageFile, document } = given

  const options = React.useMemo<CodePageOptions>(
    () => ({
      filename: given.filename ?? null,
      language: given.language,
      original: given.original ?? null,
      settings: given.settings,
      isReadOnly: given.isReadOnly,
      isDisabled: given.isDisabled,
      diagnostics: (given.diagnostics ?? []).map(
        ({ actions, ...diagnostic }) => ({
          ...diagnostic,
          actions: actions?.map((action) => action.label),
        })
      ),
      canSave: given.canSave,
      label,
      placeholder: placeholder ?? null,
      showLineNumbers,
      diff,
    }),
    [given, label, placeholder, showLineNumbers, diff]
  )

  return (
    <View
      data-slot="code-editor-content"
      className={cn(
        "cn-code-editor-content min-h-0 shrink grow overflow-hidden",
        className
      )}
      // As tall as its code, up to a screen: past that the code scrolls. A
      // height, which grows and shrinks to the room there is: a basis counts for
      // nothing in an editor without a height of its own.
      style={[{ height: Math.min(height, screen) }, style]}
      {...props}
    >
      {pageFile && document ? (
        <CodePageFrame
          file={pageFile}
          options={options}
          label={label}
          parts={parts}
          onHeight={setHeight}
        />
      ) : null}
      {/* Two versions take the engine to line up: a diff waits for it. */}
      {isReady || diff ? null : (
        <CodeEditorPreview
          text={document ? document.text : given.text}
          settings={given.settings}
          showLineNumbers={showLineNumbers}
        />
      )}
      <CodeEditorPartsContext value={parts}>{children}</CodeEditorPartsContext>
    </View>
  )
}

export { CodeEditorSurface }
export type { CodeEditorContentProps }
