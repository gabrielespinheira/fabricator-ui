import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { splitCitations } from "@/registry/bases/__base__/lib/citation-model"
import {
  type EditorBlock,
  type EditorCalloutKind,
  type EditorInline,
  type EditorMark,
  getCalloutKind,
  getRunsText,
} from "@/registry/bases/__base__/lib/editor-model"
import type { MarkdownSyntax } from "@/registry/bases/__base__/lib/markdown-parse"
import {
  createMarkdownBlockCache,
  prepareStreamingMarkdown,
} from "@/registry/bases/__base__/lib/markdown-stream"
import {
  getHeadingLevel,
  getLinkedImage,
  getMarkdownTree,
  getStringAttribute,
  getTableAlign,
  getTableRows,
  isSameMarkdownNode,
  isTaskChecked,
  type MarkdownTreeNode,
} from "@/registry/bases/__base__/lib/markdown-tree"
import {
  getMentionName,
  splitMentions,
} from "@/registry/bases/__base__/lib/mention-model"
import { MarkdownImage } from "@/registry/bases/__base__/ui/markdown-image"
import { MarkdownTableFrame } from "@/registry/bases/__base__/ui/markdown-table"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Markdown drawn with the Document typography the Editor uses, so a preview
// looks like what was written. It parses with the Editor's own parser and
// renders plain semantic HTML, with no hooks of its own, so it works in Server
// Components as well as on the client. What needs state (an image waiting to
// load or open, a table's or a code block's Copy) is a client part.
//
// While `streaming`, the unfinished end is repaired so blocks never reflow,
// and the newest words fade in as they arrive (each keeps its key, so a word
// fades once; only the last 32 are wrapped, so the rest stay plain text). The
// caret is a dot that shows only once the text stalls: it remounts with each
// word, and its own delay hides it while words keep coming. Blocks are keyed
// by position, so the text before the end keeps its nodes as the reply grows.

/** What a language's own component gets, in place of the code. */
type MarkdownCodeProps = {
  code: string
  language: string
  /** The block is still being written, so the code may be cut anywhere. */
  streaming: boolean
}

type MarkdownComponents = {
  /** Links, for example through the app's router. */
  a?: React.ComponentType<React.ComponentProps<"a">>
  /** Images, for example through `next/image`. */
  img?: React.ComponentType<React.ComponentProps<"img">>
  /**
   * Citation markers (`[^1]`, `[1]`, `【1】`), for example Citation's
   * `CitationGroup`. Without it, markers stay text.
   */
  cite?: React.ComponentType<{ indexes: number[] }>
  /**
   * Code blocks by language: `{ mermaid: MermaidDiagram }`. The others draw
   * as code.
   */
  code?: Readonly<Record<string, React.ComponentType<MarkdownCodeProps>>>
  /**
   * Mentions (`@checkout.ts`, `/review`, or inline code the app knows), for
   * example Message's `MessageMention`. Without it, they stay text.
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

function getMentionOptions(components: ResolvedComponents | undefined) {
  return components?.[MENTIONS]
}

const markdownVariants = cva("cn-markdown", {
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

function getLinkAttributes(mark: EditorMark) {
  return {
    href: mark.attrs?.href ?? "",
    title: mark.attrs?.title,
  }
}

function renderLineBreaks(text: string) {
  const lines = text.split("\n")
  return lines.flatMap((line, index) =>
    index === 0 ? [line] : [<br key={index} />, line]
  )
}

function wrapInMark(
  content: React.ReactNode,
  mark: EditorMark,
  components: MarkdownComponents | undefined
) {
  switch (mark.type) {
    case "bold":
      return (
        <strong data-slot="markdown-strong" className="cn-markdown-strong">
          {content}
        </strong>
      )
    case "italic":
      return <em data-slot="markdown-emphasis">{content}</em>
    case "strike":
      return (
        <s data-slot="markdown-strike" className="cn-markdown-strike">
          {content}
        </s>
      )
    case "code":
      return (
        <code data-slot="markdown-code" className="cn-markdown-code">
          {content}
        </code>
      )
    case "link": {
      const Link = components?.a ?? "a"
      return (
        <Link
          data-slot="markdown-link"
          className="cn-markdown-link"
          {...getLinkAttributes(mark)}
        >
          {content}
        </Link>
      )
    }
    default:
      return (
        <span data-slot="markdown-mark" data-mark={mark.type}>
          {content}
        </span>
      )
  }
}

/** Words fading in from the `fadeFrom`th, each keyed by its place. */
function renderFadingText(text: string, firstWord: number, fadeFrom: number) {
  let word = firstWord
  return text.split(/(\s+)/).map((part, index) => {
    if (part === "" || /^\s+$/.test(part)) {
      return part.includes("\n") ? <br key={`s${index}`} /> : part
    }
    const place = word++
    if (place < fadeFrom) return part
    return (
      <span
        key={`w${place}`}
        data-slot="markdown-word"
        className="cn-markdown-word"
      >
        {part}
      </span>
    )
  })
}

const countWords = (text: string) =>
  text.split(/\s+/).filter((part) => part !== "").length

/**
 * A run's text: citation markers through `cite`, mentions through `mention`,
 * the rest as words that fade (`fade`, at the end of a streaming reply) or
 * plain line breaks. `holdEnd` leaves a mention still being written at the
 * end of a stream as text until the next character ends its name.
 */
function renderRunText(
  text: string,
  cite: MarkdownComponents["cite"],
  fade: { firstWord: number; fadeFrom: number } | null,
  mentions?: MentionOptions,
  holdEnd = false
) {
  if (!cite && !mentions) {
    return fade
      ? renderFadingText(text, fade.firstWord, fade.fadeFrom)
      : renderLineBreaks(text)
  }
  let word = fade?.firstWord ?? 0
  const renderPlain = (value: string, key: string) => {
    const content = fade
      ? renderFadingText(value, word, fade.fadeFrom)
      : renderLineBreaks(value)
    word += countWords(value)
    return <React.Fragment key={key}>{content}</React.Fragment>
  }
  const renderText = (value: string, key: string, isEnd: boolean) => {
    if (!mentions || mentions.sigils.length === 0)
      return renderPlain(value, key)
    const isKnown = mentions.isKnown
    const segments = splitMentions(
      value,
      mentions.sigils,
      isKnown && ((mention) => isKnown(mention, { code: false })),
      holdEnd && isEnd
    )
    const Mention = mentions.Mention
    return segments.map((segment, index) => {
      if (segment.sigil === undefined)
        return renderPlain(segment.text, `${key}t${index}`)
      const place = word++
      const mention = (
        <Mention label={segment.text} sigil={segment.sigil} code={false}>
          {segment.text}
        </Mention>
      )
      return fade && place >= fade.fadeFrom ? (
        <span
          key={`${key}m${index}`}
          data-slot="markdown-word"
          className="cn-markdown-word"
        >
          {mention}
        </span>
      ) : (
        <React.Fragment key={`${key}m${index}`}>{mention}</React.Fragment>
      )
    })
  }
  if (!cite) return renderText(text, "r", true)
  const Cite = cite
  const segments = splitCitations(text)
  return segments.map((segment, index) => {
    if (segment.kind === "cite") {
      return <Cite key={`c${index}`} indexes={segment.indexes} />
    }
    return (
      <React.Fragment key={`t${index}`}>
        {renderText(segment.text, `t${index}`, index === segments.length - 1)}
      </React.Fragment>
    )
  })
}

/** How many words at the end of a streaming reply fade in. */
const FADING_WORDS = 32

/** Where each run's first word falls among all of them, and the total. */
function getRunWordStarts(runs: readonly EditorInline[]) {
  const starts: number[] = []
  let total = 0
  for (const run of runs) {
    starts.push(total)
    total += countWords(run.text)
  }
  return { starts, total }
}

/** Runs of marked text: each run wrapped in its marks, link outermost. */
function MarkdownInline({
  runs,
  components,
  isStreamingEnd = false,
}: {
  runs: readonly EditorInline[]
  components?: MarkdownComponents
  /** The end of a streaming reply: its last words fade in, then a caret. */
  isStreamingEnd?: boolean
}) {
  const words = isStreamingEnd ? getRunWordStarts(runs) : null
  const mentions = getMentionOptions(components)
  const rendered = runs.map((run, index) => {
    const linked = getLinkedImage(run)
    if (linked) {
      const Image = components?.img
      const image = {
        "data-slot": "markdown-image",
        className: cn("cn-markdown-image"),
        src: linked.src,
        alt: linked.alt,
        title: linked.title,
      }
      return (
        <React.Fragment key={index}>
          {wrapInMark(
            // Pressing it follows the link.
            Image ? (
              <Image {...image} />
            ) : (
              <MarkdownImage {...image} canOpen={false} />
            ),
            linked.link,
            components
          )}
        </React.Fragment>
      )
    }
    if (run.raw) {
      return (
        <span key={index} data-slot="markdown-raw" className="cn-markdown-raw">
          {run.text}
        </span>
      )
    }
    const marks = run.marks ?? []
    // A marker inside link text stays text: a mark is a link of its own.
    const isLink = marks.some((mark) => mark.type === "link")
    const isCode = marks.some((mark) => mark.type === "code")
    const firstWord = words?.starts[index]
    // Inline code the app knows is a mention, drawn in the code's place.
    const codeMention =
      mentions?.isKnown && isCode && !isLink
        ? mentions.isKnown(run.text, { code: true })
        : false
    if (mentions && codeMention) {
      const Mention = mentions.Mention
      const content = marks
        .filter((mark) => mark.type !== "code")
        .reduceRight<React.ReactNode>(
          (inner, mark) => wrapInMark(inner, mark, components),
          <Mention
            label={run.text}
            sigil={getMentionName(run.text, mentions.sigils).sigil}
            code
          >
            {wrapInMark(run.text, { type: "code" }, components)}
          </Mention>
        )
      return <React.Fragment key={index}>{content}</React.Fragment>
    }
    const content = marks.reduceRight<React.ReactNode>(
      (inner, mark) => wrapInMark(inner, mark, components),
      renderRunText(
        run.text,
        isLink ? undefined : components?.cite,
        words && firstWord !== undefined
          ? { firstWord, fadeFrom: words.total - FADING_WORDS }
          : null,
        isLink || isCode ? undefined : mentions,
        isStreamingEnd && index === runs.length - 1
      )
    )
    return <React.Fragment key={index}>{content}</React.Fragment>
  })
  if (!isStreamingEnd) return rendered
  return (
    <>
      {rendered}
      {/* Keyed by the word count: each word restarts its stall delay. */}
      <span
        key={`caret-${words?.total ?? 0}`}
        aria-hidden
        data-slot="markdown-caret"
        className="cn-markdown-caret"
      />
    </>
  )
}

const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const

/** The file name a fence names in its info string: ```ts title="app.ts". */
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
      <div data-slot="markdown-code-custom" className="cn-markdown-code-custom">
        <Code code={code} language={language} streaming={isStreamingEnd} />
      </div>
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

function MarkdownTable({
  block,
  components,
  isStatic,
}: {
  block: EditorBlock
  components?: MarkdownComponents
  isStatic?: boolean
}) {
  const [header = [], ...body] = getTableRows(block)
  const align = getTableAlign(block)
  const table = (
    <table>
      <thead>
        <tr>
          {header.map((cell, column) => (
            <th
              key={column}
              data-align={align[column] ?? undefined}
              className="cn-markdown-table-head"
            >
              <MarkdownInline runs={cell} components={components} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {body.map((row, rowIndex) => (
          <tr key={rowIndex} className="cn-markdown-table-row">
            {row.map((cell, column) => (
              <td
                key={column}
                data-align={align[column] ?? undefined}
                className="cn-markdown-table-cell"
              >
                <MarkdownInline runs={cell} components={components} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
  return isStatic ? (
    <div data-slot="markdown-table" className="cn-markdown-table">
      {table}
    </div>
  ) : (
    <MarkdownTableFrame source={block.source?.text ?? ""}>
      {table}
    </MarkdownTableFrame>
  )
}

const CALLOUTS: Record<
  EditorCalloutKind,
  { label: string; icon: React.ReactNode }
> = {
  note: {
    label: "Note",
    icon: (
      <IconPlaceholder
        lucide="InfoIcon"
        tabler="IconInfoCircle"
        hugeicons="InformationCircleIcon"
        phosphor="InfoIcon"
        remixicon="RiInformationLine"
      />
    ),
  },
  tip: {
    label: "Tip",
    icon: (
      <IconPlaceholder
        lucide="LightbulbIcon"
        tabler="IconBulb"
        hugeicons="Idea01Icon"
        phosphor="LightbulbIcon"
        remixicon="RiLightbulbLine"
      />
    ),
  },
  important: {
    label: "Important",
    icon: (
      <IconPlaceholder
        lucide="MegaphoneIcon"
        tabler="IconSpeakerphone"
        hugeicons="Megaphone01Icon"
        phosphor="MegaphoneIcon"
        remixicon="RiMegaphoneLine"
      />
    ),
  },
  warning: {
    label: "Warning",
    icon: (
      <IconPlaceholder
        lucide="TriangleAlertIcon"
        tabler="IconAlertTriangle"
        hugeicons="Alert02Icon"
        phosphor="WarningIcon"
        remixicon="RiErrorWarningLine"
      />
    ),
  },
  caution: {
    label: "Caution",
    icon: (
      <IconPlaceholder
        lucide="OctagonAlertIcon"
        tabler="IconAlertOctagon"
        hugeicons="Alert02Icon"
        phosphor="WarningOctagonIcon"
        remixicon="RiSpam2Line"
      />
    ),
  },
}

/** GitHub's alert (`> [!NOTE]`): its kind as an icon, named for screen readers. */
function MarkdownCallout({
  block,
  children,
  ...props
}: React.ComponentProps<"div"> & { block: EditorBlock }) {
  const kind = getCalloutKind(block.attrs.kind)
  const { label, icon } = CALLOUTS[kind]
  return (
    <div
      role="note"
      aria-label={label}
      data-slot="markdown-callout"
      data-kind={kind}
      className="cn-markdown-callout flex"
      {...props}
    >
      <span
        aria-hidden
        contentEditable={false}
        suppressContentEditableWarning
        className="cn-markdown-callout-icon flex shrink-0 items-center"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

function MarkdownBlock({
  block,
  components,
  isStreamingEnd = false,
  isStatic = false,
}: {
  block: EditorBlock
  components?: MarkdownComponents
  /** The end of a streaming reply: see `MarkdownInline`. */
  isStreamingEnd?: boolean
  /** Draws no buttons on pictures and tables, for a host that edits them. */
  isStatic?: boolean
}) {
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
      const Heading = HEADINGS[level - 1]
      if (!Heading)
        throw new RangeError(`Heading level ${level} is out of range.`)
      return (
        <Heading
          data-slot="markdown-heading"
          data-level={level}
          className="cn-markdown-heading"
        >
          {inline}
        </Heading>
      )
    }
    case "quote":
      return (
        <blockquote data-slot="markdown-quote" className="cn-markdown-quote">
          <p>{inline}</p>
        </blockquote>
      )
    case "callout":
      return (
        <MarkdownCallout block={block}>
          <p>{inline}</p>
        </MarkdownCallout>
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
      return <hr data-slot="markdown-divider" className="cn-markdown-divider" />
    case "image": {
      const Image = components?.img
      const image = {
        "data-slot": "markdown-image",
        className: cn("cn-markdown-image"),
        src: getStringAttribute(block, "src") ?? "",
        alt: getStringAttribute(block, "alt") ?? "",
        title: getStringAttribute(block, "title") ?? undefined,
      }
      return Image ? (
        <Image {...image} />
      ) : (
        <MarkdownImage {...image} canOpen={!isStatic} />
      )
    }
    case "table":
      return (
        <MarkdownTable
          block={block}
          components={components}
          isStatic={isStatic}
        />
      )
    case "raw":
      return (
        <pre data-slot="markdown-raw" className="cn-markdown-raw-block">
          {getRunsText(block.content)}
        </pre>
      )
    default:
      return (
        <p data-slot="markdown-paragraph" className="cn-markdown-paragraph">
          {inline}
        </p>
      )
  }
}

/** The check inside a task's box: hidden until the box is checked. */
function MarkdownTaskCheck() {
  return (
    <IconPlaceholder
      lucide="CheckIcon"
      tabler="IconCheck"
      hugeicons="Tick02Icon"
      phosphor="CheckIcon"
      remixicon="RiCheckLine"
      aria-hidden="true"
      className="cn-markdown-task-check"
    />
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
      <MarkdownInline
        runs={block.content}
        components={components}
        isStreamingEnd={isStreamingEnd}
      />
    )
  }
  const isChecked = isTaskChecked(block)
  return (
    <>
      <span
        role="checkbox"
        aria-checked={isChecked}
        aria-readonly="true"
        aria-label={isChecked ? "Done" : "Not done"}
        data-slot="markdown-task-checkbox"
        data-checked={isChecked || undefined}
        className="cn-markdown-task-checkbox group/task-check"
      >
        <MarkdownTaskCheck />
      </span>
      <span
        data-slot="markdown-task-text"
        data-checked={isChecked || undefined}
        className="cn-markdown-task-text"
      >
        <MarkdownInline
          runs={block.content}
          components={components}
          isStreamingEnd={isStreamingEnd}
        />
      </span>
    </>
  )
}

type MarkdownNodeProps = {
  node: MarkdownTreeNode
  components?: MarkdownComponents
  /** The end of a streaming reply: see `MarkdownInline`. */
  isStreamingEnd: boolean
}

// A reply that streams in parses at every token and keeps the blocks that
// read the same, so every node but the one being written skips its render.
const MarkdownNode = React.memo(
  function MarkdownNode({
    node,
    components,
    isStreamingEnd,
  }: MarkdownNodeProps) {
    if (node.kind === "block") {
      return (
        <MarkdownBlock
          block={node.block}
          components={components}
          isStreamingEnd={isStreamingEnd}
        />
      )
    }
    const List = node.ordered ? "ol" : "ul"
    return (
      <List
        data-slot="markdown-list"
        data-ordered={node.ordered}
        start={node.ordered && node.start !== 1 ? node.start : undefined}
        className="cn-markdown-list"
      >
        {node.items.map(({ block, children }, itemIndex) => {
          const isLastItem =
            isStreamingEnd && itemIndex === node.items.length - 1
          return (
            <li
              key={itemIndex}
              data-slot="markdown-list-item"
              data-task={block.type === "task" || undefined}
              data-checked={isTaskChecked(block) || undefined}
              className="cn-markdown-list-item"
            >
              <MarkdownListItemContent
                block={block}
                components={components}
                isStreamingEnd={isLastItem && children.length === 0}
              />
              <MarkdownNodes
                nodes={children}
                components={components}
                isStreaming={isLastItem}
              />
            </li>
          )
        })}
      </List>
    )
  },
  (previous, next) =>
    previous.components === next.components &&
    previous.isStreamingEnd === next.isStreamingEnd &&
    isSameMarkdownNode(previous.node, next.node)
)

function MarkdownNodes({
  nodes,
  components,
  isStreaming = false,
}: {
  nodes: readonly MarkdownTreeNode[]
  components?: MarkdownComponents
  /** Marks the last node as the end of a streaming reply. */
  isStreaming?: boolean
}) {
  // Keyed by position: a block's id is new whenever its text changes.
  return nodes.map((node, index) => (
    <MarkdownNode
      key={`${index}-${node.kind === "block" ? node.block.type : node.ordered ? "ol" : "ul"}`}
      node={node}
      components={components}
      isStreamingEnd={isStreaming && index === nodes.length - 1}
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
}: Omit<React.ComponentProps<"div">, "children"> & {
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
   * The text is still arriving: new words fade in behind a caret. `whole`
   * shows them as they come, with neither.
   */
  streaming?: boolean | "whole"
}) {
  // `useMemo`, not state: Markdown also renders in Server Components, where
  // it parses once and neither memo holds anything.
  const cache = React.useMemo(createMarkdownBlockCache, [])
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
    [cache, children, streaming, syntax]
  )
  return (
    <div
      data-slot="markdown"
      data-size={size}
      data-streaming={streaming ? true : undefined}
      aria-busy={streaming ? true : undefined}
      className={cn(markdownVariants({ size }), className)}
      {...props}
    >
      <MarkdownNodes
        nodes={nodes}
        components={resolved}
        isStreaming={streaming === true}
      />
    </div>
  )
}

export {
  Markdown,
  MarkdownBlock,
  MarkdownCallout,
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
