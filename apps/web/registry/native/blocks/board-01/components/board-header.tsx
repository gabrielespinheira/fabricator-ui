import { PlusIcon } from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"

import {
  BOARD_PEOPLE,
  BOARD_PROPERTIES,
  type BoardProject,
  type BoardRows,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import {
  type BoardTicket,
  toggleMember,
} from "@/registry/bases/__base__/blocks/board-01/lib/board-model"
import { getOptionFilter } from "@/registry/bases/__base__/lib/property-model"
import { BoardRowsMenu } from "@/registry/native/blocks/board-01/components/board-controls"
import { BoardProjectMark } from "@/registry/native/blocks/board-01/components/board-project-mark"
import {
  reaches,
  useContentWidth,
} from "@/registry/native/hooks/use-content-width"
import { AppShellHeader } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  type KanbanController,
  KanbanToolbar,
} from "@/registry/native/ui/kanban"
import { PropertyAvatar } from "@/registry/native/ui/properties"
import { useSidebar } from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"

/** The page's one row: the project, what it is filtered by, and New ticket. */
export function BoardHeader({
  board,
  project,
  rows,
  onRowsChange,
  onNewTicket,
}: {
  board: KanbanController<BoardTicket>
  project: BoardProject
  rows: BoardRows
  onRowsChange: (rows: BoardRows) => void
  onNewTicket: () => void
}) {
  const { width, onLayout } = useContentWidth()
  const { open, isMobile } = useSidebar()
  const isRoomy = reaches(width, "2xl")
  return (
    // An open sidebar has the toggle in its own header.
    <AppShellHeader trigger={open && !isMobile ? "never" : "auto"}>
      <View className="min-w-0 flex-1" onLayout={onLayout}>
        <KanbanToolbar
          board={board}
          title={
            <View
              role="heading"
              className="min-w-0 shrink flex-row items-center gap-(--density-8)"
            >
              <BoardProjectMark projectId={project.id} />
              <Text
                variant="h3"
                weight="semibold"
                numberOfLines={1}
                className="shrink"
              >
                {project.name}
              </Text>
            </View>
          }
        >
          {isRoomy ? (
            <BoardRowsMenu value={rows} onValueChange={onRowsChange} />
          ) : null}
          {reaches(width, "4xl") ? <BoardMembers board={board} /> : null}
          <Button
            size={isRoomy ? "sm" : "icon-sm"}
            accessibilityLabel="New ticket"
            onPress={onNewTicket}
          >
            <PlusIcon />
            {isRoomy ? "New ticket" : null}
          </Button>
        </KanbanToolbar>
      </View>
    </AppShellHeader>
  )
}

/** The team, each face a filter for that person's tickets. */
function BoardMembers({ board }: { board: KanbanController<BoardTicket> }) {
  const picked = getOptionFilter(board.view.filters, "assignee")
  return (
    <View
      role="group"
      accessibilityLabel="Filter by person"
      className="flex-row items-center"
    >
      {BOARD_PEOPLE.map((person, index) => {
        const isPicked = picked.includes(person.value)
        return (
          <Pressable
            key={person.value}
            accessibilityRole="button"
            accessibilityLabel={person.label}
            accessibilityState={{ selected: isPicked }}
            hitSlop={{ top: 8, bottom: 8 }}
            onPress={() =>
              board.setView({
                ...board.view,
                filters: toggleMember(
                  board.view.filters,
                  person.value,
                  BOARD_PROPERTIES
                ),
              })
            }
            className={cn(
              "rounded-full border-2",
              index > 0 && "-ms-(--density-6)",
              isPicked ? "z-1 border-primary-mark" : "border-app-shell-main",
              picked.length > 0 && !isPicked && "opacity-45"
            )}
          >
            <PropertyAvatar person={person} />
          </Pressable>
        )
      })}
    </View>
  )
}
