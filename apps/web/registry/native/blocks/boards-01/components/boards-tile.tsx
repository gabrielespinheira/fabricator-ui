import { Image, Pressable, View } from "react-native"

import { getBackground } from "@/registry/bases/__base__/blocks/boards-01/lib/boards-data"
import {
  type Board,
  describeBoard,
  getMiniature,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { BoardsStarButton } from "@/registry/native/blocks/boards-01/components/boards-controls"
import { Text } from "@/registry/native/ui/text"

// More would run off the tile.
const MOST_CARDS = 5

/** A board drawn small: its picture, and its lists as long as they are. */
export function BoardsTile({
  board,
  today,
  width,
  onOpen,
  onStarChange,
}: {
  board: Board
  today: string
  width: number
  onOpen: () => void
  onStarChange: (isStarred: boolean) => void
}) {
  const background = getBackground(board.backgroundId)
  const about = describeBoard(board, today)
  return (
    <View style={{ width }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${board.name}, ${about}`}
        onPress={onOpen}
        className="gap-(--density-8) active:opacity-80"
      >
        <View className="corner-curve aspect-16/10 overflow-hidden rounded-(--radius-card) bg-muted">
          {background ? (
            <Image
              source={{ uri: background.thumbnail }}
              resizeMode="cover"
              className="absolute inset-0 size-full"
            />
          ) : null}
          <View className="absolute inset-0 dark:bg-black/25" />
          <View className="absolute inset-x-[8%] top-[14%] flex-row items-start gap-2">
            {getMiniature(board, MOST_CARDS).map((list) => (
              <View
                key={list.id}
                className="w-[22.75%] gap-1 rounded-sm bg-background p-1"
              >
                <View className="mb-px h-1 w-1/2 rounded-full bg-foreground/35" />
                {Array.from({ length: list.count }, (_, index) => (
                  <View
                    key={index}
                    className="h-3 rounded-xs bg-foreground/10"
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
        <View className="pe-(--density-48)">
          <Text weight="medium" numberOfLines={1}>
            {board.name}
          </Text>
          <Text variant="sm" tone="muted" numberOfLines={1}>
            {about}
          </Text>
        </View>
      </Pressable>
      <BoardsStarButton
        board={board}
        onStarChange={onStarChange}
        className="absolute -end-(--density-4) -bottom-(--density-2)"
      />
    </View>
  )
}
