import * as React from "react"
import { CheckIcon, MaximizeIcon } from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Image, Linking, Pressable, ScrollView, View } from "react-native"

import { splitCitations } from "@/registry/fabricator/shared/lib/citation-model"
import {
  type EditorBlock,
  type EditorInline,
  type EditorMark,
  getRunsText,
} from "@/registry/fabricator/shared/lib/editor-model"
import type { MarkdownSyntax } from "@/registry/fabricator/shared/lib/markdown-parse"
import {
  createMarkdownBlockCache,
  prepareStreamingMarkdown,
} from "@/registry/fabricator/shared/lib/markdown-stream"
import {
  getHeadingLevel,
  getLinkedImage,
  getMarkdownTree,
  getStringAttribute,
  getTableAlign,
  getTableRows,
  isSameMarkdownNode,
  isTaskChecked,
  type MarkdownTableAlign,
  type MarkdownTreeNode,
} from "@/registry/fabricator/shared/lib/markdown-tree"
import {
  getMentionName,
  splitMentions,
} from "@/registry/fabricator/shared/lib/mention-model"
import { Button } from "@/registry/native/ui/button"
import { MarkdownViewer } from "@/registry/native/ui/markdown-viewer"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/registry/native/ui/syntax-highlight"
import { Text, TextStyle } from "@/registry/native/ui/text"

// Markdown drawn with the Document typography the Editor uses, from the
// Editor's own parser, as the website's. React Native has no em and no
// inheritance, so each text part takes the size as `data-size` (and a
// heading its level) and the style map sizes it in points.

/** What a language's own component gets, in place of the code. */
type MarkdownCodeProps = {
  code: string
  language: string
  /** The block is still being written, so the code may be cut anywhere. */
  streaming: boolean
}

type MarkdownComponents = {
  /** Links, for example through the app's router. Renders inside a Text. */
  a?: React.ComponentType<{
    href: string
    title?: string
    children?: React.ReactNode
  }>
  /** Images, for example through `expo-image`. */
  img?: React.ComponentType<{ src: string; alt: string; title?: string }>
  /**
   * Citation markers (`[^1]`, `[1]`, `【1】`), for example Citation's
   * `CitationGroup`. Renders inside a Text. Without it, markers stay text.
   */
  cite?: React.ComponentType<{ indexes: number[] }>
  /**
   * Code blocks by language: `{ mermaid: MermaidDiagram }`. The others draw
   * as code.
   */
  code?: Readonly<Record<string, React.ComponentType<MarkdownCodeProps>>>
  /**
   * Mentions (`@checkout.ts`, `/review`, or inline code the app knows), for
   * example Message's `MessageMention`. Renders inside a Text. Without it,
   * they stay text.
   */
  mention?: React.ComponentType<MarkdownMentionProps>
}

type MarkdownMentionProps = {
  /** As written: "@checkout.ts", or inline code's text. */
  label: string
  sigil?: string
  /** It was inline code. */
  code: boolean
  /** How it reads without a mention: its text, or its code. */
  children: React.ReactNode
}

// How Markdown finds mentions, carried inside `components` so every part that
// passes those along (and the memo that compares them) carries it too.
const MENTIONS = Symbol("mentions")

type MentionOptions = {
  sigils: readonly string[]
  isKnown?: (mention: string, token: { code: boolean }) => boolean
  Mention: React.ComponentType<MarkdownMentionProps>
}

type ResolvedComponents = MarkdownComponents & {
  [MENTIONS]?: MentionOptions
}

function getMentionOptions(components: MarkdownComponents | undefined) {
  return (components as ResolvedComponents | undefined)?.[MENTIONS]
}

/**
 * A run's text, with citation markers through `cite` and mentions through
 * `mention` when there are. `holdEnd` leaves a mention still being written at
 * the end of a stream as text until the next character ends its name.
 */
function renderRunText(
  text: string,
  cite: MarkdownComponents["cite"],
  mentions?: MentionOptions,
  holdEnd = false
): React.ReactNode {
  const renderText = (value: string, key: string, isEnd: boolean) => {
    if (!mentions || mentions.sigils.length === 0)
      return <React.Fragment key={key}>{value}</React.Fragment>
    const isKnown = mentions.isKnown
    const Mention = mentions.Mention
    return splitMentions(
      value,
      mentions.sigils,
      isKnown && ((mention) => isKnown(mention, { code: false })),
      holdEnd && isEnd
    ).map((segment, index) =>
      segment.sigil === undefined ? (
        <React.Fragment key={`${key}t${index}`}>{segment.text}</React.Fragment>
      ) : (
        <Mention
          key={`${key}m${index}`}
          label={segment.text}
          sigil={segment.sigil}
          code={false}
        >
          {segment.text}
        </Mention>
      )
    )
  }
  if (!cite) return mentions ? renderText(text, "r", true) : text
  const Cite = cite
  const segments = splitCitations(text)
  return segments.map((segment, index) =>
    segment.kind === "cite" ? (
      <Cite key={`c${index}`} indexes={segment.indexes} />
    ) : (
      renderText(segment.text, `t${index}`, index === segments.length - 1)
    )
  )
}

const markdownVariants = cva("cn-markdown min-w-0 flex-col", {
  variants: {
    size: {
      sm: "cn-markdown-size-sm",
      default: "cn-markdown-size-default",
      lg: "cn-markdown-size-lg",
    },
  },
  defaultVariants: { size: "default" },
})

type MarkdownSize = NonNullable<VariantProps<typeof markdownVariants>["size"]>

// The body text, sized by the document's size.
const markdownTextVariants = cva("cn-markdown-text", {
  variants: {
    size: {
      sm: "cn-markdown-text-size-sm",
      default: "cn-markdown-text-size-default",
      lg: "cn-markdown-text-size-lg",
    },
  },
  defaultVariants: { size: "default" },
})

// Code and raw Markdown: the website's 0.875em of the body.
const markdownSmallTextVariants = cva("", {
  variants: {
    size: {
      sm: "cn-markdown-small-text-size-sm",
      default: "cn-markdown-small-text-size-default",
      lg: "cn-markdown-small-text-size-lg",
    },
  },
  defaultVariants: { size: "default" },
})

// A heading's size depends on the document's size and its level: one rule
// per size, each stepping its levels with data-[level=N].
const markdownHeadingVariants = cva("cn-markdown-heading", {
  variants: {
    size: {
      sm: "cn-markdown-heading-size-sm",
      default: "cn-markdown-heading-size-default",
      lg: "cn-markdown-heading-size-lg",
    },
  },
  defaultVariants: { size: "default" },
})

type MarkdownTextData = {
  size: MarkdownSize
  level?: number
  checked?: boolean
}

const MarkdownTextContext = React.createContext<MarkdownTextData>({
  size: "default",
})

/** A Text that carries its block's level and state, which its rules read. */
function MarkdownText(props: React.ComponentProps<typeof Text>) {
  const { level, checked } = React.use(MarkdownTextContext)
  // Data variants compare strings, so the level goes as one.
  return (
    <Text
      data-level={level === undefined ? undefined : String(level)}
      data-checked={checked}
      {...props}
    />
  )
}

/** What a block's runs inherit: its level and state, on top of the size. */
function MarkdownTextScope({
  level,
  checked,
  children,
}: {
  level?: number
  checked?: boolean
  children?: React.ReactNode
}) {
  const { size } = React.use(MarkdownTextContext)
  const value = React.useMemo(
    () => ({ size, level, checked }),
    [size, level, checked]
  )
  return <MarkdownTextContext value={value}>{children}</MarkdownTextContext>
}

function openLink(href: string) {
  if (href === "") return
  Linking.openURL(href).catch(() => undefined)
}

function MarkdownLink({
  href,
  title,
  children,
}: {
  href: string
  title?: string
  children?: React.ReactNode
}) {
  return (
    <TextStyle className="cn-markdown-link">
      <MarkdownText
        data-slot="markdown-link"
        accessibilityRole="link"
        accessibilityHint={title}
        onPress={() => openLink(href)}
      >
        {children}
      </MarkdownText>
    </TextStyle>
  )
}

// Every Text sets its own colour and size, so a mark passes its look down
// through TextStyle: bold inside a link stays the link's colour.
function wrapInMark(
  content: React.ReactNode,
  mark: EditorMark,
  components: MarkdownComponents | undefined,
  size: MarkdownSize
) {
  switch (mark.type) {
    case "bold":
      return (
        <TextStyle className="cn-markdown-strong">
          <MarkdownText data-slot="markdown-strong">{content}</MarkdownText>
        </TextStyle>
      )
    case "italic":
      return (
        <TextStyle className="cn-markdown-emphasis">
          <MarkdownText data-slot="markdown-emphasis">{content}</MarkdownText>
        </TextStyle>
      )
    case "strike":
      return (
        <TextStyle className="cn-markdown-strike">
          <MarkdownText data-slot="markdown-strike">{content}</MarkdownText>
        </TextStyle>
      )
    case "code":
      return (
        <TextStyle
          className={cn(
            markdownSmallTextVariants({ size }),
            "cn-markdown-code"
          )}
        >
          <MarkdownText data-slot="markdown-code">{content}</MarkdownText>
        </TextStyle>
      )
    case "link": {
      const Link = components?.a ?? MarkdownLink
      return (
        <Link href={mark.attrs?.href ?? ""} title={mark.attrs?.title}>
          {content}
        </Link>
      )
    }
    default:
      return (
        <MarkdownText data-slot="markdown-mark" data-mark={mark.type}>
          {content}
        </MarkdownText>
      )
  }
}

/**
 * True once `signal` (the text's length) has held still for 700ms, the
 * website's reveal role, while `active`: a stream that stalled, rather than
 * one still writing.
 */
function useStreamStalled(active: boolean, signal: number) {
  const [stalledAt, setStalledAt] = React.useState<number | null>(null)
  React.useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setStalledAt(signal), 700)
    return () => clearTimeout(timer)
  }, [active, signal])
  return active && stalledAt === signal
}

/** Runs of marked text: each run wrapped in its marks, link outermost. Renders inside a Text. */
function MarkdownInline({
  runs,
  components,
  isStreamingEnd = false,
}: {
  runs: readonly EditorInline[]
  components?: MarkdownComponents
  /** The end of a streaming reply: a dot follows the last word if it stalls. */
  isStreamingEnd?: boolean
}) {
  const { size } = React.use(MarkdownTextContext)
  const mentions = getMentionOptions(components)
  const isStalled = useStreamStalled(
    isStreamingEnd,
    isStreamingEnd
      ? runs.reduce((length, run) => length + run.text.length, 0)
      : 0
  )
  const rendered = runs.map((run, index) => {
    const linked = getLinkedImage(run)
    // A picture can't sit among words here, so its description is the link.
    // One in a paragraph of its own draws: see MarkdownLinkedImages.
    if (linked) {
      return (
        <React.Fragment key={index}>
          {wrapInMark(linked.alt || "Image", linked.link, components, size)}
        </React.Fragment>
      )
    }
    if (run.raw) {
      return (
        <TextStyle
          key={index}
          className={cn(markdownSmallTextVariants({ size }), "cn-markdown-raw")}
        >
          <MarkdownText data-slot="markdown-raw">{run.text}</MarkdownText>
        </TextStyle>
      )
    }
    const marks = run.marks ?? []
    // A marker inside link text stays text: a mark is a link of its own.
    const isLink = marks.some((mark) => mark.type === "link")
    const isCode = marks.some((mark) => mark.type === "code")
    // Inline code the app knows is a mention, drawn in the code's place.
    if (
      mentions?.isKnown &&
      isCode &&
      !isLink &&
      mentions.isKnown(run.text, { code: true })
    ) {
      const Mention = mentions.Mention
      const content = marks
        .filter((mark) => mark.type !== "code")
        .reduceRight<React.ReactNode>(
          (inner, mark) => wrapInMark(inner, mark, components, size),
          <Mention
            label={run.text}
            sigil={getMentionName(run.text, mentions.sigils).sigil}
            code
          >
            {wrapInMark(run.text, { type: "code" }, components, size)}
          </Mention>
        )
      return <React.Fragment key={index}>{content}</React.Fragment>
    }
    // Text keeps "\n" as a line break, which is what a hard break is.
    const content = marks.reduceRight<React.ReactNode>(
      (inner, mark) => wrapInMark(inner, mark, components, size),
      renderRunText(
        run.text,
        isLink ? undefined : components?.cite,
        isLink || isCode ? undefined : mentions,
        isStreamingEnd && index === runs.length - 1
      )
    )
    return <React.Fragment key={index}>{content}</React.Fragment>
  })
  if (!isStreamingEnd || !isStalled) return rendered
  // Nothing marks the end while words flow; when the reply stalls, a dot
  // shows after the last word, as on the website.
  return (
    <>
      {rendered}
      <View
        aria-hidden
        importantForAccessibility="no"
        data-slot="markdown-caret"
        data-size={size}
        className="cn-markdown-caret"
      />
    </>
  )
}

// Table text: the website's 0.875em of the body, on its own line height.
const markdownTableTextVariants = cva("cn-markdown-table-text", {
  variants: {
    size: {
      sm: "cn-markdown-table-text-size-sm",
      default: "cn-markdown-table-text-size-default",
      lg: "cn-markdown-table-text-size-lg",
    },
  },
  defaultVariants: { size: "default" },
})

function MarkdownTableGrid({
  block,
  components,
}: {
  block: EditorBlock
  components?: MarkdownComponents
}) {
  const rows = getTableRows(block)
  const align = getTableAlign(block)
  const columnCount = Math.max(0, ...rows.map((row) => row.length))
  const columns = Array.from({ length: columnCount }, (_, column) => column)
  const { size } = React.use(MarkdownTextContext)
  const lastRow = rows.length - 1
  // Column by column, so a column takes its widest cell's width and grows to
  // fill the box. Cells stay on one line at one fixed height, so the rows of
  // every column line up.
  return (
    <TextStyle className={markdownTableTextVariants({ size })}>
      <View data-slot="markdown-table" className="cn-markdown-table">
        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="grow"
        >
          <View className="grow flex-row">
            {columns.map((column) => {
              const cellAlign: MarkdownTableAlign = align[column] ?? null
              return (
                <View
                  key={column}
                  data-last={column === columnCount - 1}
                  className="cn-markdown-table-column grow flex-col"
                >
                  {rows.map((row, rowIndex) => {
                    const cell = row[column] ?? []
                    return rowIndex === 0 ? (
                      <View
                        key={rowIndex}
                        role="columnheader"
                        data-size={size}
                        data-align={cellAlign ?? undefined}
                        className="cn-markdown-table-head"
                      >
                        <MarkdownText
                          selectable
                          numberOfLines={1}
                          className="cn-markdown-table-head-text"
                        >
                          <MarkdownInline runs={cell} components={components} />
                        </MarkdownText>
                      </View>
                    ) : (
                      <View
                        key={rowIndex}
                        role="cell"
                        data-align={cellAlign ?? undefined}
                        data-size={size}
                        data-last={rowIndex === lastRow}
                        className="cn-markdown-table-row cn-markdown-table-cell"
                      >
                        <MarkdownText
                          selectable
                          numberOfLines={1}
                          className="cn-markdown-table-cell-text"
                        >
                          <MarkdownInline runs={cell} components={components} />
                        </MarkdownText>
                      </View>
                    )
                  })}
                </View>
              )
            })}
          </View>
        </ScrollView>
      </View>
    </TextStyle>
  )
}

/** A table, with Copy and Expand on a row of their own: touch has no hover. */
function MarkdownTable({
  block,
  components,
}: {
  block: EditorBlock
  components?: MarkdownComponents
}) {
  const [isOpen, setOpen] = React.useState(false)
  const text = React.use(MarkdownTextContext)
  const link = components?.a
  // The viewer draws in a portal, out of reach of a citation's or a
  // mention's provider, so there they read as text.
  const plain = React.useMemo(() => (link ? { a: link } : undefined), [link])
  return (
    <View data-slot="markdown-table-frame" className="cn-markdown-table-frame">
      <MarkdownTableGrid block={block} components={components} />
      <View
        data-slot="markdown-table-actions"
        className="cn-markdown-table-actions flex-row items-center"
      >
        <SyntaxHighlightCopy
          value={block.source?.text ?? ""}
          accessibilityLabel="Copy table"
        />
        <Button
          variant="ghost"
          size="icon-sm"
          accessibilityLabel="Expand table"
          className="cn-markdown-table-action"
          onPress={() => setOpen(true)}
        >
          <MaximizeIcon />
        </Button>
      </View>
      <MarkdownViewer title="Table" open={isOpen} onOpenChange={setOpen}>
        <MarkdownTextContext value={text}>
          <ScrollView
            nestedScrollEnabled
            className="cn-markdown-viewer-table grow-0"
          >
            <MarkdownTableGrid block={block} components={plain} />
          </ScrollView>
        </MarkdownTextContext>
      </MarkdownViewer>
    </View>
  )
}

/** A paragraph that is only pictures with links, such as a row of badges. */
function MarkdownLinkedImages({ runs }: { runs: readonly EditorInline[] }) {
  return (
    <View className="cn-markdown-linked-images">
      {runs.map((run, index) => {
        const linked = getLinkedImage(run)
        if (!linked) return null
        const { src, alt, title, link } = linked
        return (
          <MarkdownLinkedImage
            key={index}
            src={src}
            alt={alt}
            title={title}
            href={link.attrs?.href ?? ""}
          />
        )
      })}
    </View>
  )
}

/** Its own size, up to the line's; a badge's room until it loads. */
function MarkdownLinkedImage({
  src,
  alt,
  title,
  href,
}: {
  src: string
  alt: string
  title?: string
  href: string
}) {
  const [width, setWidth] = React.useState<number | undefined>(88)
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={alt || "Image"}
      className="max-w-full"
      style={{ width }}
      onPress={() => openLink(href)}
    >
      <MarkdownImage
        src={src}
        alt={alt}
        title={title}
        canOpen={false}
        onWidth={setWidth}
      />
    </Pressable>
  )
}

const isOnlyLinkedImages = (runs: readonly EditorInline[]) =>
  runs.some((run) => getLinkedImage(run)) &&
  runs.every((run) => getLinkedImage(run) || run.text.trim() === "")

/** A picture. Pressing it opens it large, where a pinch zooms in on iOS. */
function MarkdownImage({
  src,
  alt,
  title,
  canOpen = true,
  onWidth,
}: {
  src: string
  alt: string
  title?: string
  /** Pressing it opens it large. Off inside a link, which it follows. */
  canOpen?: boolean
  /** Its own width once it loads; none when it can't be drawn. */
  onWidth?: (width: number | undefined) => void
}) {
  const [size, setSize] = React.useState<{ width: number; height: number }>()
  const [hasFailed, setFailed] = React.useState(false)
  const [isOpen, setOpen] = React.useState(false)
  const ratio = size ? size.width / size.height : canOpen ? 16 / 9 : 88 / 20
  // An SVG badge is the common one: React Native can't draw it.
  if (hasFailed) {
    return <Text className="cn-markdown-image-alt">{alt || "Image"}</Text>
  }
  const image = (
    <Image
      data-slot="markdown-image"
      source={{ uri: src }}
      accessibilityLabel={alt}
      accessibilityHint={title}
      resizeMode="contain"
      className="cn-markdown-image w-full"
      // Never larger than it is.
      style={{ aspectRatio: ratio, maxWidth: size?.width }}
      onLoad={(event) => {
        const { width, height } = event.nativeEvent.source
        if (width <= 0 || height <= 0) return
        setSize({ width, height })
        onWidth?.(width)
      }}
      onError={() => {
        setFailed(true)
        onWidth?.(undefined)
      }}
    />
  )
  if (!canOpen || !src) return image
  return (
    <>
      <Pressable
        data-slot="markdown-image-open"
        role="button"
        accessibilityLabel={alt ? `Open image: ${alt}` : "Open image"}
        className="cn-markdown-image-open"
        onPress={() => setOpen(true)}
      >
        {image}
      </Pressable>
      <MarkdownViewer
        title={alt || "Image"}
        open={isOpen}
        onOpenChange={setOpen}
      >
        <ScrollView
          maximumZoomScale={4}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          className="cn-markdown-viewer-image grow-0"
          contentContainerClassName="items-center"
        >
          <Image
            source={{ uri: src }}
            accessibilityLabel={alt}
            resizeMode="contain"
            className="w-full"
            style={{ aspectRatio: ratio }}
          />
        </ScrollView>
      </MarkdownViewer>
    </>
  )
}

/** A filename from the fence's meta (```ts title="app.ts"), for the title bar. */
function getCodeFilename(meta: string | null) {
  return meta?.match(/title=["']([^"']+)["']/)?.[1]
}

/** Code through Syntax Highlight: its panel, title bar, Copy and colours. */
function MarkdownCodeBlock({
  block,
  components,
  isStreamingEnd = false,
}: {
  block: EditorBlock
  components?: MarkdownComponents
  /** The end of a streaming reply: the caret follows the last line. */
  isStreamingEnd?: boolean
}) {
  const code = getRunsText(block.content)
  const language = getStringAttribute(block, "language") ?? undefined
  const languages = components?.code
  const Code =
    language && languages && Object.hasOwn(languages, language)
      ? languages[language]
      : undefined
  if (Code && language) {
    return (
      <View
        data-slot="markdown-code-custom"
        className="cn-markdown-code-custom"
      >
        <Code code={code} language={language} streaming={isStreamingEnd} />
      </View>
    )
  }
  return (
    <SyntaxHighlight
      code={code}
      language={language}
      filename={getCodeFilename(getStringAttribute(block, "meta"))}
      data-slot="markdown-code-block"
      className="cn-markdown-code-block"
    >
      <SyntaxHighlightHeader>
        <SyntaxHighlightIcon />
        <SyntaxHighlightTitle />
        <SyntaxHighlightCopy />
      </SyntaxHighlightHeader>
      <SyntaxHighlightContent streaming={isStreamingEnd} />
    </SyntaxHighlight>
  )
}

function MarkdownBlock({
  block,
  components,
  isFirst = false,
  isStreamingEnd = false,
}: {
  block: EditorBlock
  components?: MarkdownComponents
  /** Whether the block opens the document, which takes no space above a heading. */
  isFirst?: boolean
  /** The end of a streaming reply: see `MarkdownInline`. */
  isStreamingEnd?: boolean
}) {
  const { size } = React.use(MarkdownTextContext)
  const inline = (
    <MarkdownInline
      runs={block.content}
      components={components}
      isStreamingEnd={isStreamingEnd}
    />
  )
  switch (block.type) {
    case "heading": {
      const level = getHeadingLevel(block)
      return (
        <MarkdownTextScope level={level}>
          <TextStyle className={markdownHeadingVariants({ size })}>
            <MarkdownText
              selectable
              data-slot="markdown-heading"
              data-first={isFirst}
              accessibilityRole="header"
              aria-level={level}
            >
              {inline}
            </MarkdownText>
          </TextStyle>
        </MarkdownTextScope>
      )
    }
    // A callout reads as a quote until native draws its own.
    case "callout":
    case "quote":
      return (
        <View
          data-slot="markdown-quote"
          data-size={size}
          className="cn-markdown-quote"
        >
          <TextStyle className="cn-markdown-quote-text">
            <MarkdownText selectable>{inline}</MarkdownText>
          </TextStyle>
        </View>
      )
    case "code":
      return (
        <MarkdownCodeBlock
          block={block}
          components={components}
          isStreamingEnd={isStreamingEnd}
        />
      )
    case "divider":
      return (
        <View
          data-slot="markdown-divider"
          data-size={size}
          accessibilityRole="none"
          className="cn-markdown-divider"
        />
      )
    case "image": {
      const ImagePart = components?.img ?? MarkdownImage
      return (
        <ImagePart
          src={getStringAttribute(block, "src") ?? ""}
          alt={getStringAttribute(block, "alt") ?? ""}
          title={getStringAttribute(block, "title") ?? undefined}
        />
      )
    }
    case "table":
      return <MarkdownTable block={block} components={components} />
    case "raw":
      return (
        <View
          data-slot="markdown-raw"
          data-size={size}
          className="cn-markdown-raw-block"
        >
          <TextStyle className="cn-markdown-raw-block-text">
            <MarkdownText selectable>{getRunsText(block.content)}</MarkdownText>
          </TextStyle>
        </View>
      )
    default:
      if (isOnlyLinkedImages(block.content)) {
        return <MarkdownLinkedImages runs={block.content} />
      }
      return (
        <MarkdownText
          selectable
          data-slot="markdown-paragraph"
          className="cn-markdown-paragraph"
        >
          {inline}
        </MarkdownText>
      )
  }
}

// A disc at every depth, as the website's lists.
const BULLET = "•"

// The bullet's room before the text, which a number doesn't take.
const markdownBulletVariants = cva("", {
  variants: {
    size: {
      sm: "cn-markdown-bullet-size-sm",
      default: "cn-markdown-bullet-size-default",
      lg: "cn-markdown-bullet-size-lg",
    },
  },
  defaultVariants: { size: "default" },
})

/** The check: 0.75em of the body. */
const CHECK_SIZES: Record<MarkdownSize, number> = {
  sm: 10.5,
  default: 12,
  lg: 13.5,
}

/** The check inside a done task's box, for a checkbox of your own. */
function MarkdownTaskCheck() {
  const { size } = React.use(MarkdownTextContext)
  return (
    <TextStyle className="cn-markdown-task-check">
      <CheckIcon size={CHECK_SIZES[size]} strokeWidth={3} aria-hidden />
    </TextStyle>
  )
}

function MarkdownTaskCheckbox({ isChecked }: { isChecked: boolean }) {
  const { size } = React.use(MarkdownTextContext)
  return (
    <View
      data-slot="markdown-task-checkbox"
      data-size={size}
      data-checked={isChecked}
      role="checkbox"
      aria-checked={isChecked}
      aria-disabled
      accessibilityLabel={isChecked ? "Done" : "Not done"}
      className="cn-markdown-task-checkbox items-center justify-center self-start"
    >
      {isChecked ? <MarkdownTaskCheck /> : null}
    </View>
  )
}

function MarkdownListItemContent({
  block,
  components,
  isStreamingEnd = false,
}: {
  block: EditorBlock
  components?: MarkdownComponents
  isStreamingEnd?: boolean
}) {
  if (block.type !== "task") {
    return (
      <MarkdownText selectable>
        <MarkdownInline
          runs={block.content}
          components={components}
          isStreamingEnd={isStreamingEnd}
        />
      </MarkdownText>
    )
  }
  const isChecked = isTaskChecked(block)
  return (
    <MarkdownTextScope checked={isChecked}>
      <TextStyle className="cn-markdown-task-text">
        <MarkdownText selectable data-slot="markdown-task-text">
          <MarkdownInline
            runs={block.content}
            components={components}
            isStreamingEnd={isStreamingEnd}
          />
        </MarkdownText>
      </TextStyle>
    </MarkdownTextScope>
  )
}

type MarkdownNodeProps = {
  node: MarkdownTreeNode
  components?: MarkdownComponents
  depth: number
  isFirst: boolean
  /** The end of a streaming reply: see `MarkdownInline`. */
  isStreamingEnd: boolean
}

// A reply that streams in parses at every token and keeps the blocks that
// read the same, so every node but the one being written skips its render.
const MarkdownNode = React.memo(
  function MarkdownNode({
    node,
    components,
    depth,
    isFirst,
    isStreamingEnd,
  }: MarkdownNodeProps) {
    const { size } = React.use(MarkdownTextContext)
    if (node.kind === "block") {
      const block = (
        <MarkdownBlock
          block={node.block}
          components={components}
          isFirst={isFirst}
          isStreamingEnd={isStreamingEnd}
        />
      )
      if (depth === 0) return block
      // A paragraph (or any block) that belongs to the list item above it:
      // under the item's text, after it, as a nested list sits.
      return (
        <View
          data-slot="markdown-list-item-block"
          data-size={size}
          className="cn-markdown-list-item-block"
        >
          {block}
        </View>
      )
    }
    return (
      <View
        data-slot="markdown-list"
        data-ordered={node.ordered}
        data-size={size}
        data-nested={depth > 0}
        className="cn-markdown-list"
      >
        {node.items.map(({ block, children }, index) => {
          const isTask = block.type === "task"
          const isLastItem = isStreamingEnd && index === node.items.length - 1
          return (
            <View
              key={index}
              data-slot="markdown-list-item"
              data-task={isTask}
              data-checked={isTaskChecked(block)}
              className="cn-markdown-list-item flex-row items-start"
            >
              <View data-size={size} className="cn-markdown-list-marker">
                {isTask ? (
                  <MarkdownTaskCheckbox isChecked={isTaskChecked(block)} />
                ) : (
                  <MarkdownText
                    aria-hidden
                    importantForAccessibility="no"
                    className={cn(
                      "cn-markdown-list-marker-text",
                      node.ordered
                        ? undefined
                        : markdownBulletVariants({ size })
                    )}
                  >
                    {node.ordered ? `${node.start + index}.` : BULLET}
                  </MarkdownText>
                )}
              </View>
              <View className="min-w-0 flex-1 flex-col">
                <MarkdownListItemContent
                  block={block}
                  components={components}
                  isStreamingEnd={isLastItem && children.length === 0}
                />
                <MarkdownNodes
                  nodes={children}
                  components={components}
                  depth={depth + 1}
                  isStreaming={isLastItem}
                />
              </View>
            </View>
          )
        })}
      </View>
    )
  },
  (previous, next) =>
    previous.components === next.components &&
    previous.depth === next.depth &&
    previous.isFirst === next.isFirst &&
    previous.isStreamingEnd === next.isStreamingEnd &&
    isSameMarkdownNode(previous.node, next.node)
)

function MarkdownNodes({
  nodes,
  components,
  depth = 0,
  isStreaming = false,
}: {
  nodes: readonly MarkdownTreeNode[]
  components?: MarkdownComponents
  depth?: number
  /** Marks the last node as the end of a streaming reply. */
  isStreaming?: boolean
}) {
  // Keyed by position: a block's id is new whenever its text changes.
  return nodes.map((node, nodeIndex) => (
    <MarkdownNode
      key={`${nodeIndex}-${node.kind === "block" ? node.block.type : "list"}`}
      node={node}
      components={components}
      depth={depth}
      isFirst={depth === 0 && nodeIndex === 0}
      isStreamingEnd={isStreaming && nodeIndex === nodes.length - 1}
    />
  ))
}

/** Whether a mention names something real; `code` for inline code. */
type MarkdownMentionCheck = (
  mention: string,
  token: { code: boolean }
) => boolean

function Markdown({
  children,
  size = "default",
  components,
  mentions,
  isKnownMention,
  syntax,
  streaming = false,
  className,
  ...props
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The Markdown to show. */
  children: string
  size?: MarkdownSize
  /** Replace how links, images, citation markers or mentions render. */
  components?: MarkdownComponents
  /** Sigils whose mentions `components.mention` draws, such as `@` and `/`. */
  mentions?: readonly string[]
  /**
   * Whether a mention names something real; unknown ones stay text. Inline
   * code is offered too (`code: true`), only when this is set. Keep it
   * stable (`useCallback`): a new one redraws the whole reply.
   */
  isKnownMention?: MarkdownMentionCheck
  /** Extra block syntax, the same kits the Editor takes. */
  syntax?: readonly MarkdownSyntax[]
  /**
   * The text is still arriving: a caret follows the last word. `whole` draws
   * none.
   */
  streaming?: boolean | "whole"
}) {
  const [cache] = React.useState(createMarkdownBlockCache)
  // Sigils by value, so a literal array doesn't redraw every block per token.
  const sigilKey = mentions?.length ? mentions.join(" ") : undefined
  const resolved = React.useMemo<MarkdownComponents | undefined>(() => {
    const Mention = components?.mention
    if (!Mention || (sigilKey === undefined && !isKnownMention))
      return components
    const options: MentionOptions = {
      sigils: sigilKey?.split(" ") ?? [],
      isKnown: isKnownMention,
      Mention,
    }
    return { ...components, [MENTIONS]: options } as ResolvedComponents
  }, [components, sigilKey, isKnownMention])
  const nodes = React.useMemo(
    () =>
      getMarkdownTree(
        cache.parse(streaming ? prepareStreamingMarkdown(children) : children, {
          syntax,
        })
      ),
    [cache, children, syntax, streaming]
  )
  const text = React.useMemo(() => ({ size }), [size])
  return (
    <MarkdownTextContext value={text}>
      <TextStyle className={markdownTextVariants({ size })}>
        <View
          data-slot="markdown"
          data-size={size}
          aria-busy={streaming ? true : undefined}
          className={cn(markdownVariants({ size }), className)}
          {...props}
        >
          <MarkdownNodes
            nodes={nodes}
            components={resolved}
            isStreaming={streaming === true}
          />
        </View>
      </TextStyle>
    </MarkdownTextContext>
  )
}

export {
  Markdown,
  MarkdownBlock,
  MarkdownImage,
  MarkdownInline,
  MarkdownTaskCheck,
  markdownVariants,
}
export type {
  MarkdownCodeProps,
  MarkdownComponents,
  MarkdownMentionCheck,
  MarkdownMentionProps,
  MarkdownSize,
}
