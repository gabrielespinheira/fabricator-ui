import {
  MediaGrid,
  MediaGridItem,
} from "@/styles/base-fabricator/ui/media-grid"

const photo = (id: string, width: number, height: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&h=${height}&fit=crop&auto=format&q=80`

/** Each keeps its own shape, between a phone held upright and a wide film. */
const PHOTOS = [
  {
    id: "1507525428034-b723cf961d3e",
    name: "Sunrise over the beach",
    width: 1600,
    height: 900,
  },
  {
    id: "1441974231531-c6227db76b6e",
    name: "Morning light in the forest",
    width: 900,
    height: 1200,
  },
]

export function MediaGridShapes() {
  return (
    <div className="flex w-full max-w-lg flex-col gap-(--density-gap-24)">
      {PHOTOS.map(({ id, name, width, height }) => (
        <MediaGrid key={id} maxHeight={320}>
          <MediaGridItem
            file={{ name, src: photo(id, width, height) }}
            width={width}
            height={height}
          />
        </MediaGrid>
      ))}
    </div>
  )
}
