import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  ImageGeneration,
  ImageGenerationActions,
  ImageGenerationCopy,
  ImageGenerationDownload,
  ImageGenerationExpand,
  ImageGenerationGrid,
  ImageGenerationMedia,
  ImageGenerationRegenerate,
  ImageGenerationStatus,
  type ImageGenerationGridImage,
  type ImageGenerationStage,
} from "@/registry/native/ui/image-generation"
import { Text } from "@/registry/native/ui/text"

const photo = (id: string, width: number) =>
  `https://images.unsplash.com/photo-${id}?w=${width}&q=80&auto=format&fit=crop`

const SINGLE = "1506905925346-21bda4d32df4"
const PHOTOS = [
  "1507525428034-b723cf961d3e",
  "1470071459604-3b5ec3a7fe05",
  "1519681393784-d120267933ba",
  "1501785888041-af3ef285b470",
]

// A stand-in provider: a moment in line, then progress, then a partial image
// that refines, then the result.
const STEPS: { status: ImageGenerationStage; progress?: number; ms: number }[] =
  [
    { status: "queued", ms: 1200 },
    { status: "generating", progress: 0.15, ms: 700 },
    { status: "generating", progress: 0.46, ms: 700 },
    { status: "generating", progress: 0.78, ms: 700 },
    { status: "refining", ms: 1400 },
    { status: "complete", ms: 0 },
  ]

function SingleDemo() {
  const [run, setRun] = React.useState(0)
  const [step, setStep] = React.useState(0)
  const [isStopped, setStopped] = React.useState(false)
  const current = STEPS[step] ?? STEPS[STEPS.length - 1]
  const status = isStopped ? "cancelled" : current.status
  React.useEffect(() => {
    if (current.ms === 0 || isStopped) return
    const timer = setTimeout(() => setStep((index) => index + 1), current.ms)
    return () => clearTimeout(timer)
  }, [current, run, isStopped])
  const restart = () => {
    setStep(0)
    setStopped(false)
    setRun((count) => count + 1)
  }
  return (
    <ImageGeneration
      status={status}
      progress={current.progress}
      prompt="A quiet mountain landscape at sunrise, low mist, film grain"
      width={1024}
      height={1024}
    >
      <ImageGenerationMedia
        src={status === "complete" ? photo(SINGLE, 900) : undefined}
        preview={status === "refining" ? photo(SINGLE, 32) : undefined}
        onRetry={restart}
      >
        <ImageGenerationActions>
          <ImageGenerationCopy />
          <ImageGenerationDownload />
          <ImageGenerationRegenerate onRegenerate={restart} />
          <ImageGenerationExpand />
        </ImageGenerationActions>
      </ImageGenerationMedia>
      <ImageGenerationStatus
        position={2}
        duration={4700}
        onCancel={() => setStopped(true)}
      />
    </ImageGeneration>
  )
}

// Each slot arrives on its own clock; the last one fails on the first run.
const ARRIVALS = [900, 1500, 2300, 3000]

function GridDemo() {
  const [run, setRun] = React.useState(0)
  const [note, setNote] = React.useState("")
  const [images, setImages] = React.useState<ImageGenerationGridImage[]>(() =>
    PHOTOS.map(() => ({ status: "generating" }))
  )
  const update = (index: number, image: ImageGenerationGridImage) =>
    setImages((current) =>
      current.map((item, at) => (at === index ? image : item))
    )

  React.useEffect(() => {
    const timers = PHOTOS.flatMap((id, index) => [
      setTimeout(
        () => update(index, { status: "refining", preview: photo(id, 32) }),
        ARRIVALS[index] * 0.6
      ),
      setTimeout(
        () =>
          update(
            index,
            run === 0 && index === 3
              ? { status: "error", error: "The provider timed out." }
              : { status: "complete", src: photo(id, 800) }
          ),
        ARRIVALS[index]
      ),
    ])
    return () => timers.forEach(clearTimeout)
  }, [run])

  return (
    <View className="gap-2 self-stretch">
      <ImageGenerationGrid
        images={images}
        prompt="A sunlit room above the sea, windows open to towering summer clouds, patterned tiles and potted plants"
        duration={18_000}
        onUse={(index) => setNote(`Image ${index + 1} added to the message.`)}
        onDownload={(index) => setNote(`Downloaded image ${index + 1}.`)}
        onRegenerate={(index) => {
          if (index === undefined) {
            setImages(PHOTOS.map(() => ({ status: "generating" })))
            setRun((count) => count + 1)
            return
          }
          update(index, { status: "generating" })
          setTimeout(
            () =>
              update(index, {
                status: "complete",
                src: photo(PHOTOS[index], 800),
              }),
            1200
          )
        }}
      />
      <Text className="text-sm text-muted-foreground">{note}</Text>
    </View>
  )
}

function ImageGenerationExample() {
  return (
    <ExampleWrapper>
      <Example title="States">
        <View className="gap-6">
          <ImageGeneration
            status="queued"
            prompt="A quiet mountain landscape"
            width={1024}
            height={1024}
          >
            <ImageGenerationMedia />
            <ImageGenerationStatus position={2} />
          </ImageGeneration>
          <ImageGeneration
            status="error"
            prompt="A quiet mountain landscape"
            width={1024}
            height={1024}
          >
            <ImageGenerationMedia
              error="The prompt was flagged by the provider's safety filter."
              onRetry={() => {}}
            />
            <ImageGenerationStatus />
          </ImageGeneration>
          <ImageGeneration
            status="cancelled"
            prompt="A quiet mountain landscape"
            width={1024}
            height={1024}
          >
            <ImageGenerationMedia onRetry={() => {}} />
            <ImageGenerationStatus />
          </ImageGeneration>
        </View>
      </Example>
      <Example title="Generating">
        <SingleDemo />
      </Example>
      <Example title="Grid">
        <GridDemo />
      </Example>
    </ExampleWrapper>
  )
}

export { ImageGenerationExample }
