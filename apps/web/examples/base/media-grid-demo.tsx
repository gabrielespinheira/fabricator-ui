import {
  MediaGrid,
  MediaGridItem,
} from "@/styles/base-fabricator/ui/media-grid"

const photo = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&fit=crop&auto=format&q=80`

const PHOTOS = [
  { id: "1501785888041-af3ef285b470", name: "Rowing boats on the lake" },
  { id: "1506905925346-21bda4d32df4", name: "Clouds under the peaks at dusk" },
  { id: "1441974231531-c6227db76b6e", name: "Morning light in the forest" },
  { id: "1464822759023-fed622ff2c3b", name: "The valley and its river" },
  { id: "1507525428034-b723cf961d3e", name: "Sunrise over the beach" },
  {
    id: "1469474968028-56623f02e42e",
    name: "Someone on a rock above the hills",
  },
]

export function MediaGridDemo() {
  return (
    <MediaGrid className="max-w-lg">
      {PHOTOS.map(({ id, name }) => (
        <MediaGridItem
          key={id}
          file={{ name, src: photo(id, 1600), thumbnail: photo(id, 640) }}
        />
      ))}
    </MediaGrid>
  )
}
