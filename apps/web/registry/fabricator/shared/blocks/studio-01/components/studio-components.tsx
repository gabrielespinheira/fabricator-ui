"use client"

import * as React from "react"

import {
  type FilmInput,
  type FilmOutput,
  getPosterColumns,
  getPosterPhoto,
  type PosterInput,
  type PosterOutput,
  STUDIO_FILM,
} from "@/registry/bases/__base__/blocks/studio-01/lib/studio-media"
import {
  film,
  getMomentReference,
  getTakeReference,
  posters,
  pressKit,
} from "@/registry/bases/__base__/blocks/studio-01/lib/studio-tools"
import { askUser } from "@/registry/bases/__base__/lib/chat-component-model"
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
import {
  VideoPlayer,
  type VideoPlayerActions,
} from "@/registry/bases/__base__/ui/video-player"

// What the agent's tools look like in the chat.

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
  const playerRef = React.useRef<VideoPlayerActions>(null)
  const version = artifact?.version ?? 1

  // The player keeps its own clock; a note reads it when pressed.
  const note = () =>
    draft?.("", {
      references: getMomentReference(
        artifact,
        playerRef.current?.getTime() ?? 0
      ),
    })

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
          <VideoPlayer
            actionsRef={playerRef}
            src={STUDIO_FILM.src}
            poster={STUDIO_FILM.poster}
            title={`Launch film v${version}`}
            variant={display === "pip" ? "compact" : "default"}
            onPlayingChange={setPlaying}
            className="size-full"
          />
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
