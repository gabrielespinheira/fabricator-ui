"use client"

import * as React from "react"

import {
  ImageGenerationGrid,
  type ImageGenerationGridImage,
} from "@/styles/base-fabricator/ui/image-generation"

const PHOTOS = [
  "1507525428034-b723cf961d3e",
  "1470071459604-3b5ec3a7fe05",
  "1519681393784-d120267933ba",
  "1501785888041-af3ef285b470",
]

const photo = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=80&auto=format&fit=crop`

const PROMPT =
  "A sunlit room above the sea, windows open to towering summer clouds, patterned tiles and potted plants, painted background, warm afternoon light"

// Each slot arrives on its own clock; the last one fails on the first run.
const ARRIVALS = [900, 1500, 2300, 3000]

function useStandInRun() {
  const [run, setRun] = React.useState(0)
  const [images, setImages] = React.useState<ImageGenerationGridImage[]>(() =>
    PHOTOS.map(() => ({ status: "generating" }))
  )

  React.useEffect(() => {
    const timers = PHOTOS.flatMap((id, index) => [
      setTimeout(
        () =>
          setImages((current) =>
            current.map((image, at) =>
              at === index
                ? { status: "refining", preview: photo(id, 32) }
                : image
            )
          ),
        ARRIVALS[index] * 0.6
      ),
      setTimeout(
        () =>
          setImages((current) =>
            current.map((image, at) =>
              at !== index
                ? image
                : run === 0 && index === 3
                  ? { status: "error", error: "The provider timed out." }
                  : { status: "complete", src: photo(id, 800) }
            )
          ),
        ARRIVALS[index]
      ),
    ])
    return () => timers.forEach(clearTimeout)
  }, [run])

  const regenerate = (index?: number) => {
    if (index === undefined) {
      setImages(PHOTOS.map(() => ({ status: "generating" })))
      setRun((count) => count + 1)
      return
    }
    setImages((current) =>
      current.map((image, at) =>
        at === index ? { status: "generating" } : image
      )
    )
    setTimeout(
      () =>
        setImages((current) =>
          current.map((image, at) =>
            at === index
              ? { status: "complete", src: photo(PHOTOS[index], 800) }
              : image
          )
        ),
      1200
    )
  }

  return { images, regenerate }
}

export function ImageGenerationGridExample() {
  const { images, regenerate } = useStandInRun()
  const [note, setNote] = React.useState("")

  return (
    <div className="flex w-full max-w-md flex-col gap-(--density-gap-12)">
      <ImageGenerationGrid
        images={images}
        prompt={PROMPT}
        duration={18_000}
        onUse={(index) => setNote(`Image ${index + 1} added to the message.`)}
        onDownload={(index) => setNote(`Downloaded image ${index + 1}.`)}
        onRegenerate={regenerate}
      />
      <p role="status" className="min-h-5 type-sm text-muted-foreground">
        {note}
      </p>
    </div>
  )
}
