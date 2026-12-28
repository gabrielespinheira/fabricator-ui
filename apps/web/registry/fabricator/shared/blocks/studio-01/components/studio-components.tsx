"use client"

import * as React from "react"

import {
  type FilmInput,
  type FilmOutput,
  getPosterColumns,
  getPosterPhoto,
  getPosterRatio,
  type PosterInput,
  type PosterOutput,
  STUDIO_FILM,
} from "@/registry/bases/__base__/blocks/studio-01/lib/studio-media"
import {
  askUser,
  type ChatReference,
  defineChatComponent,
  type JsonSchemaObject,
} from "@/registry/bases/__base__/lib/chat-component-model"
import {
  Artifact,
  ArtifactActions,
  ArtifactContent,
  ArtifactDescription,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactNotice,
  ArtifactTitle,
  ArtifactVersions,
} from "@/registry/bases/__base__/ui/artifact"
import { Button } from "@/registry/bases/__base__/ui/button"
import type { ChatComponentPropsOf } from "@/registry/bases/__base__/ui/chat-component"
import { VideoPlayer } from "@/registry/bases/__base__/ui/video-player"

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
  },
  displays: ["inline", "panel", "fullscreen"],
  artifact: () => "posters:launch",
  // The takes side by side, so the box is their size before they're made.
  size: ({ input }) => ({ aspectRatio: getPosterRatio(input as PosterInput) }),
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
  },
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
  const { artifact, draft, send } = props
  const input = props.input as PosterInput
  const output = props.output as PosterOutput | undefined
  const [chosen, setChosen] = React.useState(1)

  return (
    <Artifact {...props}>
      <ArtifactHeader>
        <ArtifactTitle>Launch posters</ArtifactTitle>
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      <ArtifactContent>
        {output ? (
          <div
            role="group"
            aria-label="Takes"
            className="grid size-full auto-rows-fr gap-(--density-8)"
            style={{
              gridTemplateColumns: `repeat(${getPosterColumns(input)}, minmax(0, 1fr))`,
            }}
          >
            {output.takes.map((photo, index) => {
              const take = index + 1
              return (
                <button
                  key={photo}
                  type="button"
                  aria-label={`Take ${take}`}
                  aria-pressed={take === chosen}
                  onClick={() => setChosen(take)}
                  className="group/take relative min-h-0 cursor-pointer overflow-hidden rounded-(--radius-card) outline-none"
                >
                  <img
                    src={getPosterPhoto(photo, 480)}
                    alt=""
                    className="size-full object-cover"
                  />
                  {/* On the picture, so the row's edges never clip it. */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[inherit] ring-0 ring-foreground transition-shadow duration-feedback ease-feedback ring-inset group-focus-visible/take:ring-2 group-focus-visible/take:ring-ring group-aria-pressed/take:shadow-[inset_0_0_0_4px_var(--color-background)] group-aria-pressed/take:ring-2"
                  />
                </button>
              )
            })}
          </div>
        ) : null}
      </ArtifactContent>
      {output && send ? (
        <ArtifactFooter>
          <Button
            size="sm"
            onClick={() =>
              send("Use this one", {
                references: getTakeReference(artifact, chosen),
              })
            }
          >
            Use take {chosen}
          </Button>
          {draft ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                draft("More like this, ", {
                  references: getTakeReference(artifact, chosen),
                })
              }
            >
              More like this
            </Button>
          ) : null}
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
        <ArtifactTitle>{`Launch film v${version}`}</ArtifactTitle>
        <ArtifactDescription>
          {output
            ? `${output.seconds}s · ${input.title ?? STUDIO_FILM.title}`
            : undefined}
        </ArtifactDescription>
        <ArtifactVersions />
        <ArtifactActions />
      </ArtifactHeader>
      <ArtifactContent>
        {output ? (
          <div ref={playerRef} className="size-full">
            <VideoPlayer
              src={STUDIO_FILM.src}
              poster={STUDIO_FILM.poster}
              title={`Launch film v${version}`}
              variant={display === "pip" ? "compact" : "default"}
              onPlayingChange={setPlaying}
              className="size-full"
            />
          </div>
        ) : null}
      </ArtifactContent>
      {output && draft && display !== "pip" ? (
        <ArtifactFooter>
          <Button size="sm" variant="secondary" onClick={note}>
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
