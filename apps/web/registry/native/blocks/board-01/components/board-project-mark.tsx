import {
  BoxIcon,
  ShoppingBagIcon,
  SmartphoneIcon,
  StarIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"

import { type BoardProjectId } from "@/registry/bases/__base__/blocks/board-01/lib/board-data"
import { TextStyle } from "@/registry/native/ui/text"

const MARKS: Record<
  BoardProjectId,
  { icon: typeof BoxIcon; tile: string; glyph: string }
> = {
  storefront: {
    icon: ShoppingBagIcon,
    tile: "bg-chart-series-1/15",
    glyph: "text-chart-series-1",
  },
  mobile: {
    icon: SmartphoneIcon,
    tile: "bg-chart-series-5/15",
    glyph: "text-chart-series-5",
  },
  fulfilment: {
    icon: BoxIcon,
    tile: "bg-chart-series-2/15",
    glyph: "text-chart-series-2",
  },
  loyalty: {
    icon: StarIcon,
    tile: "bg-chart-series-6/15",
    glyph: "text-chart-series-6",
  },
}

/** A project's picture: its icon on a tile of its colour. */
export function BoardProjectMark({ projectId }: { projectId: BoardProjectId }) {
  const { icon: Icon, tile, glyph } = MARKS[projectId]
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      className={cn(
        "size-(--density-20) shrink-0 items-center justify-center rounded-(--radius-inner)",
        tile
      )}
    >
      <TextStyle className={glyph}>
        <Icon size={12} />
      </TextStyle>
    </View>
  )
}
