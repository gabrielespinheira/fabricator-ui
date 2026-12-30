import {
  MediaGrid,
  MediaGridItem,
} from "@/styles/base-fabricator/ui/media-grid"

const photo = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=1600&fit=crop&auto=format&q=80`

export function MediaGridVideo() {
  return (
    <MediaGrid className="max-w-lg">
      <MediaGridItem
        file={{
          name: "A llama looks both ways",
          src: "/media/video/llama-drama.mp4",
          thumbnail: "/media/video/llama-drama.jpg",
        }}
        duration={58}
      />
      <MediaGridItem
        file={{
          name: "Rowing boats on the lake",
          src: photo("1501785888041-af3ef285b470"),
        }}
      />
      <MediaGridItem
        file={{
          name: "Clouds under the peaks at dusk",
          src: photo("1506905925346-21bda4d32df4"),
        }}
      />
    </MediaGrid>
  )
}
