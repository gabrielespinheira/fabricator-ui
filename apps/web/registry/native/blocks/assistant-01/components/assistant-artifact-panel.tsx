// What the assistant made, beside the conversation: the chart, the numbers
// under it, and the two ways to take them elsewhere. The panel docks where
// the conversation keeps its width, floats over it on a tablet, and rises as
// a drawer on a phone.
import * as React from "react"
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import {
  type AssistantArtifact,
  type AssistantArtifactColumn,
  type AssistantArtifactRow,
  formatArtifactValue,
  getArtifactChartData,
  isEndAligned,
  toArtifactCsv,
  toArtifactFileName,
  toArtifactText,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import {
  AssistantArtifactTableHeader,
  NAME_COLUMN,
} from "@/registry/native/blocks/assistant-01/components/assistant-artifact-table-header"
import { AssistantIconButton } from "@/registry/native/blocks/assistant-01/components/assistant-controls"
import { useAssistantCopy } from "@/registry/native/blocks/assistant-01/hooks/use-assistant-copy"
import { downloadAssistantFile } from "@/registry/native/blocks/assistant-01/lib/assistant-download"
import {
  AppShellPanel,
  AppShellPanelClose,
  AppShellPanelContent,
  AppShellPanelHeader,
  AppShellPanelTitle,
} from "@/registry/native/ui/app-shell"
import { BarChart } from "@/registry/native/ui/bar-chart"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableRow,
} from "@/registry/native/ui/table"
import { Text } from "@/registry/native/ui/text"

export const ASSISTANT_ARTIFACT_PANEL = "artifact"

function ArtifactCell({
  column,
  row,
  isFirst,
}: {
  column: AssistantArtifactColumn
  row: AssistantArtifactRow
  isFirst: boolean
}) {
  const value = row[column.key]
  const isChange = column.format === "change" && typeof value === "number"
  return (
    <TableCell
      className={cn(
        isFirst && "flex-1",
        isEndAligned(column) ? "text-end tabular-nums" : "text-foreground",
        isChange && value > 0 && "text-success-text",
        isChange && value < 0 && "text-destructive-text"
      )}
      style={isFirst ? NAME_COLUMN : undefined}
    >
      {formatArtifactValue(value, column.format)}
    </TableCell>
  )
}

function ArtifactTable({ artifact }: { artifact: AssistantArtifact }) {
  const { columns, rows, total } = artifact
  const [width, setWidth] = React.useState(0)
  return (
    // Bleeds by the cells' padding, so the text sits on the panel's edge.
    <View
      className="-mx-(--density-12)"
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width
        setWidth((current) => (Math.abs(current - next) < 0.5 ? current : next))
      }}
    >
      {width > 0 ? (
        // A new width starts the table over: its column widths only grow.
        <Table
          key={Math.round(width)}
          accessibilityLabel={artifact.title}
          style={{ width }}
        >
          <AssistantArtifactTableHeader columns={columns} />
          <TableBody>
            {rows.map((row, index) => (
              // The row counts its own children as its columns.
              <TableRow key={index}>
                {columns.map((column, columnIndex) => (
                  <ArtifactCell
                    key={column.key}
                    column={column}
                    row={row}
                    isFirst={columnIndex === 0}
                  />
                ))}
              </TableRow>
            ))}
          </TableBody>
          {total ? (
            <TableFooter>
              <TableRow>
                {columns.map((column, columnIndex) => (
                  <ArtifactCell
                    key={column.key}
                    column={column}
                    row={total}
                    isFirst={columnIndex === 0}
                  />
                ))}
              </TableRow>
            </TableFooter>
          ) : null}
        </Table>
      ) : null}
    </View>
  )
}

function ArtifactChart({ artifact }: { artifact: AssistantArtifact }) {
  const { chart, columns } = artifact
  const data = React.useMemo(() => getArtifactChartData(artifact), [artifact])
  const config = React.useMemo(
    () => ({ value: { label: chart.label } }),
    [chart.label]
  )
  const format =
    columns.find((column) => column.key === chart.value)?.format ?? "count"
  return (
    <BarChart
      data={data}
      config={config}
      index="label"
      layout="horizontal"
      label={`${artifact.title}: ${artifact.scope}`}
      formatValue={(value) => formatArtifactValue(value, format)}
      className="h-56 w-full"
    />
  )
}

export function AssistantArtifactPanel({
  artifact,
}: {
  artifact: AssistantArtifact
}) {
  const { isCopied, copy } = useAssistantCopy()
  return (
    <AppShellPanel
      id={ASSISTANT_ARTIFACT_PANEL}
      label={artifact.title}
      defaultOpen
      defaultWidth={400}
      minWidth={340}
      maxWidth={560}
    >
      <AppShellPanelHeader>
        <AppShellPanelTitle>{artifact.title}</AppShellPanelTitle>
        <AssistantIconButton
          label={isCopied ? "Copied" : "Copy table"}
          onPress={() => copy(toArtifactText(artifact))}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </AssistantIconButton>
        <AssistantIconButton
          label="Download CSV"
          onPress={() =>
            downloadAssistantFile(
              toArtifactFileName(artifact.title),
              "text/csv",
              toArtifactCsv(artifact)
            )
          }
        >
          <DownloadIcon />
        </AssistantIconButton>
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent>
        <ArtifactBody artifact={artifact} />
      </AppShellPanelContent>
    </AppShellPanel>
  )
}

function ArtifactBody({ artifact }: { artifact: AssistantArtifact }) {
  return (
    <View className="gap-(--density-gap-24) px-(--density-12) pt-(--density-4) pb-(--density-gap-24)">
      <View className="gap-(--density-12)">
        <Text tone="muted">{artifact.scope}</Text>
        <ArtifactChart artifact={artifact} />
      </View>
      <ArtifactTable artifact={artifact} />
      <Text variant="sm" tone="muted">
        From {artifact.source}
      </Text>
    </View>
  )
}
