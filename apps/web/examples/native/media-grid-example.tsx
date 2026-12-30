import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"

import { Button } from "@/registry/native/ui/button"
import { MediaGrid, MediaGridItem } from "@/registry/native/ui/media-grid"

const MEDIA = "https://fabricator.sharphaw.com/media"

const photo = (id: string, width = 1600, height = 1000) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&h=${height}&fit=crop&auto=format&q=80`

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

function Photos({ count }: { count: number }) {
  return (
    <MediaGrid>
      {PHOTOS.slice(0, count).map(({ id, name }) => (
        <MediaGridItem
          key={id}
          file={{ name, src: photo(id), thumbnail: photo(id, 640, 400) }}
        />
      ))}
    </MediaGrid>
  )
}

function Editable() {
  const [photos, setPhotos] = React.useState(PHOTOS.slice(0, 4))
  return (
    <>
      <MediaGrid>
        {photos.map(({ id, name }, index) => (
          <MediaGridItem
            key={id}
            file={{ name, src: photo(id, 640, 400) }}
            state={index === 3 ? "uploading" : "done"}
            onRemove={() =>
              setPhotos((current) => current.filter((item) => item.id !== id))
            }
          />
        ))}
      </MediaGrid>
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={photos.length === 4}
        onPress={() => setPhotos(PHOTOS.slice(0, 4))}
      >
        Put them back
      </Button>
    </>
  )
}

function MediaGridExample() {
  return (
    <ExampleWrapper fit>
      <Example title="Six photos">
        <Photos count={6} />
      </Example>
      <Example title="Two and three">
        <Photos count={2} />
        <Photos count={3} />
      </Example>
      <Example title="On its own">
        <MediaGrid maxHeight={320}>
          <MediaGridItem
            file={{ name: PHOTOS[2].name, src: photo(PHOTOS[2].id, 900, 1200) }}
            width={900}
            height={1200}
          />
        </MediaGrid>
      </Example>
      <Example title="A video">
        <MediaGrid>
          <MediaGridItem
            file={{
              name: "Sintel, the trailer",
              type: "video/mp4",
              src: `${MEDIA}/sintel-trailer.mp4`,
              thumbnail: `${MEDIA}/sintel-trailer.jpg`,
            }}
            duration={52}
          />
          <MediaGridItem
            file={{ name: PHOTOS[0].name, src: photo(PHOTOS[0].id) }}
          />
        </MediaGrid>
      </Example>
      <Example title="Before sending">
        <Editable />
      </Example>
    </ExampleWrapper>
  )
}

export { MediaGridExample }
