"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  MediaGrid,
  MediaGridItem,
} from "@/styles/base-fabricator/ui/media-grid"

const photo = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=1600&fit=crop&auto=format&q=80`

const PHOTOS = [
  { id: "1501785888041-af3ef285b470", name: "Rowing boats on the lake" },
  { id: "1506905925346-21bda4d32df4", name: "Clouds under the peaks at dusk" },
  { id: "1441974231531-c6227db76b6e", name: "Morning light in the forest" },
  { id: "1464822759023-fed622ff2c3b", name: "The valley and its river" },
]

export function MediaGridEdit() {
  const [photos, setPhotos] = React.useState(PHOTOS)
  // The last one stays on its way, as an upload would.
  const uploading = PHOTOS.at(-1)?.id

  return (
    <div className="flex w-full max-w-lg flex-col items-start gap-(--density-gap-16)">
      <MediaGrid>
        {photos.map(({ id, name }) => (
          <MediaGridItem
            key={id}
            file={{ name, src: photo(id) }}
            state={id === uploading ? "uploading" : "done"}
            onRemove={() =>
              setPhotos((current) => current.filter((item) => item.id !== id))
            }
          />
        ))}
      </MediaGrid>
      <Button
        variant="outline"
        size="sm"
        disabled={photos.length === PHOTOS.length}
        onClick={() => setPhotos(PHOTOS)}
      >
        Put them back
      </Button>
    </div>
  )
}
