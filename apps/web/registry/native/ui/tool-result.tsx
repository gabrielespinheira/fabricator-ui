import * as React from "react"
import { cn } from "cn"
import { Linking, Pressable, ScrollView, View } from "react-native"

import { getLanguageFromFilename } from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import {
  getToolDataNode,
  getToolDataShape,
  type ToolContentBlock,
  type ToolDataNode,
  type ToolDataShape,
} from "@/registry/fabricator/shared/lib/tool-content-model"
import { Button } from "@/registry/native/ui/button"
import { MarkdownImage } from "@/registry/native/ui/markdown"
import {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
} from "@/registry/native/ui/syntax-highlight"
import { Text } from "@/registry/native/ui/text"
import { ToolCallText } from "@/registry/native/ui/tool-call"

// What a tool gave back, in the shape it has: an MCP call's text, pictures,
// sound and files in their order, and its data as a table, as labelled rows
// or as a tree that opens. Raw JSON is one press away, on Copy.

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
    <Text className="cn-tool-result-node-text">
      {node.key === undefined ? null : (
        <Text className="cn-tool-result-key">{`${node.key}  `}</Text>
      )}
      <Text data-kind={node.kind} className="cn-tool-result-value">
        {node.preview}
      </Text>
    </Text>
  )
  if (!node.children) {
    return <View className="cn-tool-result-node justify-center">{words}</View>
  }
  return (
    <View className="min-w-0">
      <Pressable
        role="button"
        aria-expanded={isOpen}
        className="cn-tool-result-node cn-tool-result-branch flex-row items-center"
        onPress={() => setOpen(!isOpen)}
      >
        {words}
        <Text aria-hidden className="cn-tool-result-toggle">
          {isOpen ? "−" : "+"}
        </Text>
      </Pressable>
      {children ? (
        <View className="cn-tool-result-children">
          {children.slice(0, limit).map((child, index) => (
            <ToolDataTreeNode key={child.key ?? index} node={child} />
          ))}
          {children.length > limit ? (
            <Button
              variant="ghost"
              size="xs"
              className="cn-tool-result-more self-start"
              onPress={() => setLimit(limit + BRANCH_LIMIT)}
            >
              {children.length - limit} more
            </Button>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

/** Column by column, so each takes its widest cell's width. */
function ToolResultTable({
  shape,
}: {
  shape: Extract<ToolDataShape, { type: "table" }>
}) {
  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      accessibilityLabel="Result"
      contentContainerClassName="grow"
    >
      <ScrollView nestedScrollEnabled className="cn-tool-result-scroll">
        <View className="cn-tool-result-table grow flex-row">
          {shape.columns.map((column, index) => (
            <View
              key={column.key}
              data-last={index === shape.columns.length - 1}
              className="cn-tool-result-column grow"
            >
              <Text
                numberOfLines={1}
                role="columnheader"
                data-numeric={column.isNumeric}
                className="cn-tool-result-head"
              >
                {column.label}
              </Text>
              {shape.rows.map((row, rowIndex) => (
                <View key={rowIndex} className="cn-tool-result-row">
                  <Text
                    numberOfLines={1}
                    role="cell"
                    data-numeric={column.isNumeric}
                    className="cn-tool-result-cell"
                  >
                    {row[index]}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
        {shape.hidden > 0 ? (
          <Text className="cn-tool-result-hidden">
            {shape.hidden} more rows
          </Text>
        ) : null}
      </ScrollView>
    </ScrollView>
  )
}

/** Data in the shape it reads best: a table, labelled rows, or a tree. */
function ToolResultData({ data }: { data: unknown }) {
  const shape = React.useMemo(() => getToolDataShape(data), [data])
  const root = React.useMemo(() => getToolDataNode(data), [data])
  const json = React.useMemo(() => JSON.stringify(data, null, 2) ?? "", [data])
  return (
    <View
      data-slot="tool-result-data"
      data-shape={shape.type}
      className="cn-tool-result-data"
    >
      {shape.type === "table" ? (
        <ToolResultTable shape={shape} />
      ) : shape.type === "rows" ? (
        <View className="cn-tool-result-rows">
          {shape.rows.map((row) => (
            <View key={row.key} className="cn-tool-call-argument">
              <Text className="cn-tool-call-argument-label">{row.label}</Text>
              <Text className="cn-tool-result-text">{row.value}</Text>
            </View>
          ))}
        </View>
      ) : (
        <ScrollView nestedScrollEnabled className="cn-tool-result-tree">
          <ToolDataTreeNode node={root} defaultOpen />
        </ScrollView>
      )}
      <SyntaxHighlightCopy
        value={json}
        accessibilityLabel="Copy as JSON"
        className="cn-tool-result-copy absolute"
      />
    </View>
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
    <View className="cn-tool-result-resource min-w-0">
      {isWeb ? (
        <Text
          accessibilityRole="link"
          accessibilityHint="Opens in the browser"
          numberOfLines={1}
          className="cn-tool-result-link"
          onPress={() => void Linking.openURL(block.uri)}
        >
          {name}
        </Text>
      ) : (
        <Text numberOfLines={1} className="cn-tool-result-name">
          {name}
        </Text>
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
    </View>
  )
}

type ToolResultProps = Omit<React.ComponentProps<typeof View>, "children"> & {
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
    <View
      data-slot="tool-result"
      className={cn("cn-tool-result min-w-0", className)}
      {...props}
    >
      {data !== undefined ? <ToolResultData data={data} /> : null}
      {blocks.map((block, index) => {
        switch (block.type) {
          case "text":
            return block.text.trim() ? (
              <ToolCallText key={index}>{block.text}</ToolCallText>
            ) : null
          case "image":
            return (
              <View key={index} className="cn-tool-result-image">
                <MarkdownImage
                  src={block.url}
                  alt={block.alt ?? "Picture from the tool"}
                />
              </View>
            )
          case "audio":
            // React Native plays no sound of its own, so the system does.
            return /^https?:\/\//.test(block.url) ? (
              <Text
                key={index}
                accessibilityRole="link"
                accessibilityHint="Opens in the browser"
                className="cn-tool-result-link"
                onPress={() => void Linking.openURL(block.url)}
              >
                {block.alt ?? "Sound from the tool"}
              </Text>
            ) : (
              <Text key={index} className="cn-tool-result-name">
                {block.alt ?? "Sound from the tool"}
              </Text>
            )
          case "resource":
            return <ToolResultResource key={index} block={block} />
        }
      })}
    </View>
  )
}

export { ToolResult, type ToolResultProps }
