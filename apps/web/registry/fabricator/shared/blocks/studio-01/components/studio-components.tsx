"use client"

import * as React from "react"

import {
  getPosterPhoto,
  STUDIO_FILM,
  type FilmInput,
  type FilmOutput,
  type PosterInput,
  type PosterOutput,
} from "@/registry/bases/__base__/blocks/studio-01/lib/studio-media"
import {
  askUser,
  defineChatComponent,
  type ChatReference,
  type JsonSchemaObject,
} from "@/registry/bases/__base__/lib/chat-component-model"
import {
  Artifact,
  ArtifactActions,
  ArtifactDescription,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactTitle,
  ArtifactVersions,
} from "@/registry/bases/__base__/ui/artifact"
import { Button } from "@/registry/bases/__base__/ui/button"
import type { ChatComponentPropsOf } from "@/registry/bases/__base__/ui/chat-component"
import {
  ImageGenerationGrid,
  type ImageGenerationGridImage,
} from "@/registry/bases/__base__/ui/image-generation"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The studio's chat components. Each definition is shared with the server,
// where it becomes the agent's tool; the renderers are the app's own UI.
// Inputs are JSON Schema, which types as a plain record, so each renderer
// reads its input through the types in studio-media.

export const posters = defineChatComponent({
  name: "generate_posters",
  title: "Posters",
  description:
    "Make poster takes. The person chooses one; their choice comes back as a reference to the take.",
  input: {
    type: "object",
    properties: {
      prompt: { type: "string" },
      count: { type: "number", minimum: 1, maximum: 4 },
      aspect: { type: "string", enum: ["3:4", "1:1", "16:9"] },
    },
    required: ["prompt"],
  } as JsonSchemaObject,
  displays: ["inline", "panel", "fullscreen"],
  artifact: () => "posters:launch",
  size: ({ input }) => ({
    aspectRatio: ((input as PosterInput).aspect ?? "3:4").replace(":", " / "),
  }),
  text: ({ input, output }) => {
    const takes = (output as PosterOutput | undefined)?.takes.length
    return takes
      ? `Made ${takes} posters`
      : `Making posters: ${(input as PosterInput).prompt ?? ""}`
  },
  modelOutput: () => "Made the takes. Wait for the person to choose one.",
})

export const film = defineChatComponent({
  name: "render_film",
  title: "Launch film",
  description:
    "Render the launch film. Notes come back as references with a time; each render is a new version.",
  input: {
    type: "object",
    properties: { title: { type: "string" }, notes: { type: "array" } },
  } as JsonSchemaObject,
  displays: ["inline", "panel", "pip", "fullscreen"],
  artifact: () => "film:launch",
  size: () => ({ aspectRatio: "16 / 9" }),
  text: ({ output }) =>
    output
      ? `Rendered a ${(output as FilmOutput).seconds}s film`
      : "Rendering the film",
})

/** No renderer on purpose: the call shows as its text line. */
export const pressKit = defineChatComponent({
  name: "export_press_kit",
  title: "Press kit",
  text: ({ output }) =>
    output ? "Exported the press kit" : "Exporting the press kit",
})

function getTakeReference(
  artifact: ChatComponentPropsOf<typeof posters>["artifact"],
  take: number
): ChatReference[] {
  if (!artifact) return []
  return [
    {
      kind: "artifact",
      id: `${artifact.key}#${take}`,
      label: "Poster",
      key: artifact.key,
      version: artifact.version,
      take: String(take),
    },
  ]
}

function PosterTakes(props: ChatComponentPropsOf<typeof posters>) {
  const { artifact, draft, send, status, display } = props
  const input = props.input as PosterInput
  const output = props.output as PosterOutput | undefined
  const count = input.count ?? 4
  const [width, height] = (input.aspect ?? "3:4").split(":").map(Number)
  const images: ImageGenerationGridImage[] = Array.from(
    { length: count },
    (_, index) => {
      const take = output?.takes[index]
      if (take) return { status: "complete", src: getPosterPhoto(take, 720) }
      if (status === "error")
        return { status: "error", error: "The render failed." }
      return { status: "generating" }
    }
  )

  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <IconPlaceholder
            lucide="ImageIcon"
            tabler="IconPhoto"
            hugeicons="Image01Icon"
            phosphor="ImageIcon"
            remixicon="RiImageLine"
          />
        </ArtifactIcon>
        <ArtifactTitle>Launch posters</ArtifactTitle>
        <ArtifactDescription>{input.aspect}</ArtifactDescription>
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      <ImageGenerationGrid
        images={images}
        prompt={input.prompt ?? ""}
        width={width}
        height={height}
        className={display === "inline" ? undefined : "w-full"}
        onUse={
          draft
            ? (index) =>
                draft("", { references: getTakeReference(artifact, index + 1) })
            : undefined
        }
      />
      {output && send ? (
        <ArtifactFooter>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              send("Continue with this one", {
                references: getTakeReference(artifact, 2),
              })
            }
          >
            Continue with take 2
          </Button>
        </ArtifactFooter>
      ) : null}
      <ArtifactNotice />
    </Artifact>
  )
}

function FilmCard(props: ChatComponentPropsOf<typeof film>) {
  const { artifact, draft, setPlaying, display } = props
  const output = props.output as FilmOutput | undefined
  const input = props.input as FilmInput
  const playerRef = React.useRef<HTMLDivElement>(null)
  const version = artifact?.version ?? 1

  // The player keeps its own clock; a note reads it when pressed.
  const note = () => {
    const video = playerRef.current?.querySelector("video")
    const at = Math.floor(video?.currentTime ?? 0)
    draft?.("", {
      references: artifact
        ? [
            {
              kind: "artifact",
              id: `${artifact.key}@${version}~${at}`,
              // The chip adds the time: "Launch film v1 at 0:04".
              label: `Launch film v${version}`,
              key: artifact.key,
              version,
              at,
            },
          ]
        : [],
    })
  }

  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactIcon>
          <IconPlaceholder
            lucide="VideoIcon"
            tabler="IconVideo"
            hugeicons="Video01Icon"
            phosphor="VideoCameraIcon"
            remixicon="RiVideoLine"
          />
        </ArtifactIcon>
        <ArtifactTitle>{`Launch film v${version}`}</ArtifactTitle>
        <ArtifactDescription>
          {output
            ? `${output.seconds}s · ${input.title ?? STUDIO_FILM.title}`
            : undefined}
        </ArtifactDescription>
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      {output ? (
        <div ref={playerRef}>
          <VideoPlayer
            src={STUDIO_FILM.src}
            poster={STUDIO_FILM.poster}
            title={`Launch film v${version}`}
            variant={display === "pip" ? "compact" : "default"}
            onPlayingChange={setPlaying}
            className="w-full"
          />
        </div>
      ) : (
        <div className="aspect-video w-full rounded-(--radius-control) bg-muted" />
      )}
      {output && draft && display !== "pip" ? (
        <ArtifactFooter>
          <Button size="sm" variant="outline" onClick={note}>
            Note at this time
          </Button>
        </ArtifactFooter>
      ) : null}
      <ArtifactNotice />
    </Artifact>
  )
}

export const STUDIO_COMPONENTS = [
  posters.render(PosterTakes),
  film.render(FilmCard),
  pressKit.render(null),
  askUser.render(null),
]
