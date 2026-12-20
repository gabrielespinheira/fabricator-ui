import { cn } from "cn"

import {
  type AssistantArtifactColumn,
  isEndAligned,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-artifact-model"
import { TableHead, TableHeader, TableRow } from "@/registry/native/ui/table"

/**
 * The first column, the rows' names, takes what the numbers leave, as the
 * website's table lays itself out to its width. It needs the table held to a
 * width: the table scrolls sideways and nothing else bounds its rows.
 */
export const NAME_COLUMN = { minWidth: 0 }

export function AssistantArtifactTableHeader({
  columns,
}: {
  columns: AssistantArtifactColumn[]
}) {
  return (
    <TableHeader>
      <TableRow>
        {columns.map((column, index) => (
          <TableHead
            key={column.key}
            className={cn(
              index === 0 && "flex-1",
              isEndAligned(column) && "text-end"
            )}
            style={index === 0 ? NAME_COLUMN : undefined}
          >
            {column.label}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  )
}
