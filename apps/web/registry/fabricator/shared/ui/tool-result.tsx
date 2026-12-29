"use client"

// What a tool gave back, in the shape it has: an MCP call's text, pictures,
// sound and files in their order, and its data as a table, as labelled rows
// or as a tree that opens. Raw JSON is one press away, on Copy.
import * as React from "react"
import { cn } from "cn"

import { getLanguageFromFilename } from "@/registry/bases/__base__/lib/syntax-highlight-model"
import {
  getToolDataNode,
  getToolDataShape,
  type ToolContentBlock,
  type ToolDataNode,
} from "@/registry/bases/__base__/lib/tool-content-model"
import { AgentDisclosureChevron } from "@/registry/bases/__base__/ui/agent-status"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { MarkdownImage } from "@/registry/bases/__base__/ui/markdown-image"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/bases/__base__/ui/syntax-highlight"
import { ToolCallText } from "@/registry/bases/__base__/ui/tool-call"

/** Children a branch shows before it asks for the rest. */
const BRANCH_LIMIT = 100

/** One line of the tree; a branch reads its children only once it opens. */
function ToolDataTreeNode({
  node,
  defaultOpen = false,
}: {
  node: ToolDataNode
  defaultOpen?: boolean
}) {
  const [isOpen, setOpen] = React.useState(defaultOpen)
  const [limit, setLimit] = React.useState(BRANCH_LIMIT)
  const children = React.useMemo(
    () => (isOpen ? node.children?.() : undefined),
    [isOpen, node]
  )
  const words = (
    <>
      {node.key !== undefined ? (
        <span className="cn-tool-result-key shrink-0">{node.key}</span>
      ) : null}
      <span
        data-kind={node.kind}
        className="cn-tool-result-value min-w-0 wrap-anywhere"
      >
        {node.preview}
      </span>
    </>
  )
  if (!node.children) {
    return (
      <li className="cn-tool-result-node flex min-w-0 items-baseline">
        {words}
      </li>
    )
  }
  return (
    <li className="min-w-0">
      <button
        type="button"
        aria-expanded={isOpen}
        className="cn-tool-result-node cn-tool-result-branch flex max-w-full min-w-0 items-center text-start"
        onClick={() => setOpen(!isOpen)}
      >
        {words}
        <AgentDisclosureChevron direction="end" />
      </button>
      {children ? (
        <ul className="cn-tool-result-children">
          {children.slice(0, limit).map((child, index) => (
            <ToolDataTreeNode key={child.key ?? index} node={child} />
          ))}
          {children.length > limit ? (
            <li>
              <button
                type="button"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "xs" }),
                  "cn-tool-result-more"
                )}
                onClick={() => setLimit(limit + BRANCH_LIMIT)}
              >
                {children.length - limit} more
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  )
}

/** Data in the shape it reads best: a table, labelled rows, or a tree. */
function ToolResultData({ data }: { data: unknown }) {
  const shape = React.useMemo(() => getToolDataShape(data), [data])
  const root = React.useMemo(() => getToolDataNode(data), [data])
  const json = React.useMemo(() => JSON.stringify(data, null, 2) ?? "", [data])
  return (
    <div
      data-slot="tool-result-data"
      data-shape={shape.type}
      className="cn-tool-result-data relative"
    >
      {shape.type === "table" ? (
        <div
          tabIndex={0}
          role="region"
          aria-label="Result"
          className="cn-tool-result-scroll"
        >
          <table className="cn-tool-result-table">
            <thead>
              <tr>
                {shape.columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    data-numeric={column.isNumeric ? "" : undefined}
                    className="cn-tool-result-head"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shape.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="cn-tool-result-row">
                  {row.map((cell, index) => (
                    <td
                      key={shape.columns[index]?.key ?? index}
                      data-numeric={
                        shape.columns[index]?.isNumeric ? "" : undefined
                      }
                      className="cn-tool-result-cell"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {shape.hidden > 0 ? (
            <p className="cn-tool-result-hidden">{shape.hidden} more rows</p>
          ) : null}
        </div>
      ) : shape.type === "rows" ? (
        <dl className="cn-tool-call-arguments cn-tool-result-rows grid">
          {shape.rows.map((row) => (
            <div key={row.key} className="cn-tool-call-argument grid">
              <dt className="cn-tool-call-argument-label">{row.label}</dt>
              <dd className="cn-tool-result-text min-w-0 wrap-anywhere">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <ul className="cn-tool-result-tree">
          <ToolDataTreeNode node={root} defaultOpen />
        </ul>
      )}
      <SyntaxHighlightCopy
        value={json}
        aria-label="Copy as JSON"
        className="cn-tool-result-copy"
      />
    </div>
  )
}

/** A file the server points at, with its text when it sent it. */
function ToolResultResource({
  block,
}: {
  block: Extract<ToolContentBlock, { type: "resource" }>
}) {
  const name = block.title ?? block.uri.split("/").at(-1) ?? block.uri
  const isWeb = /^https?:\/\//.test(block.uri)
  return (
    <div className="cn-tool-result-resource flex min-w-0 flex-col">
      {isWeb ? (
        <a
          href={block.uri}
          target="_blank"
          rel="noreferrer"
          className="cn-tool-result-link self-start truncate"
        >
          {name}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : (
        <span title={block.uri} className="cn-tool-result-name truncate">
          {name}
        </span>
      )}
      {block.text ? (
        <SyntaxHighlight
          variant="well"
          code={block.text}
          language={getLanguageFromFilename(block.uri) ?? "text"}
        >
          <SyntaxHighlightContent
            wrap
            className="cn-tool-call-output-content"
          />
          <SyntaxHighlightCopy />
        </SyntaxHighlight>
      ) : null}
    </div>
  )
}

type ToolResultProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The parts it came in, in order. */
  blocks?: readonly ToolContentBlock[]
  /** The same result as data, drawn first. */
  data?: unknown
}

/** A tool's result in parts, under its line. */
function ToolResult({
  blocks = [],
  data,
  className,
  ...props
}: ToolResultProps) {
  return (
    <div
      data-slot="tool-result"
      className={cn("cn-tool-result flex min-w-0 flex-col", className)}
      {...props}
    >
      {data !== undefined ? <ToolResultData data={data} /> : null}
      {blocks.map((block, index) => {
        switch (block.type) {
          case "text":
            return block.text.trim() ? (
              <ToolCallText key={index} className="whitespace-pre-wrap">
                {block.text}
              </ToolCallText>
            ) : null
          case "image":
            return (
              <div key={index} className="cn-tool-result-image">
                <MarkdownImage
                  src={block.url}
                  alt={block.alt ?? "Picture from the tool"}
                  className="cn-markdown-image"
                />
              </div>
            )
          case "audio":
            return (
              <audio
                key={index}
                controls
                preload="none"
                src={block.url}
                aria-label={block.alt ?? "Sound from the tool"}
                className="cn-tool-result-audio"
              />
            )
          case "resource":
            return <ToolResultResource key={index} block={block} />
        }
      })}
    </div>
  )
}

export { ToolResult, type ToolResultProps }
