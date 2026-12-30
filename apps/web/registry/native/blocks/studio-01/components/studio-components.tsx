import * as React from "react"
import { Image, Pressable, View } from "react-native"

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
} from "@/registry/native/ui/artifact"
import { Button } from "@/registry/native/ui/button"
import { type ChatComponentPropsOf } from "@/registry/native/ui/chat-component"
import {
  VideoPlayer,
  type VideoPlayerActions,
} from "@/registry/native/ui/video-player"

// What the agent's tools look like in the chat.

/** Where the sample film is. Put your own site's address here. */
const MEDIA_ORIGIN = "https://fabricator.sharphaw.com"

function getMediaUrl(path: string) {
  return path.startsWith("/") ? `${MEDIA_ORIGIN}${path}` : path
}

/** The takes in rows, the way they'd hang on a wall. */
function toRows<Item>(items: readonly Item[], columns: number) {
  return Array.from({ length: Math.ceil(items.length / columns) }, (_, row) =>
    items.slice(row * columns, (row + 1) * columns)
  )
}

function PosterTakes(props: ChatComponentPropsOf<typeof posters>) {
  const { artifact, draft, send } = props
  const output = props.output as PosterOutput | undefined
  const columns = getPosterColumns(props.input as PosterInput)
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
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Takes"
            className="size-full gap-(--density-8)"
          >
            {toRows(output.takes, columns).map((row, rowIndex) => (
              <View
                key={rowIndex}
                className="min-h-0 flex-1 flex-row gap-(--density-8)"
              >
                {row.map((photo, index) => {
                  const take = rowIndex * columns + index + 1
                  const isChosen = take === chosen
                  return (
                    <Pressable
                      key={photo}
                      accessibilityRole="radio"
                      accessibilityLabel={`Take ${take}`}
                      accessibilityState={{ checked: isChosen }}
                      onPress={() => setChosen(take)}
                      className="relative min-w-0 flex-1 overflow-hidden rounded-(--radius-card) bg-muted active:opacity-80"
                    >
                      <Image
                        source={{ uri: getPosterPhoto(photo, 480) }}
                        alt=""
                        resizeMode="cover"
                        className="absolute inset-0 size-full"
                      />
                      {isChosen ? (
                        <View className="absolute inset-0 rounded-(--radius-card) border-2 border-foreground p-0.5">
                          <View className="flex-1 rounded-(--radius-control) border-2 border-background" />
                        </View>
                      ) : null}
                    </Pressable>
                  )
                })}
              </View>
            ))}
          </View>
        ) : null}
      </ArtifactContent>
      {output && send ? (
        <ArtifactFooter>
          <Button
            size="sm"
            onPress={() =>
              send("Use this one", {
                references: getTakeReference(artifact, chosen),
              })
            }
          >
            {`Use take ${chosen}`}
          </Button>
          {draft ? (
            <Button
              size="sm"
              variant="ghost"
              onPress={() =>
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
  const note = () => {
    const at = playerRef.current?.getTime() ?? 0
    playerRef.current?.pause()
    // The composer is behind the panel and the full screen.
    if (display !== "inline") props.close?.()
    draft?.("", { references: getMomentReference(artifact, at) })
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
          <VideoPlayer
            // One playback wherever the card goes: the panel, the dock and
            // full screen each take it over without stopping it.
            playbackId={artifact ? `${artifact.key}@${version}` : undefined}
            actionsRef={playerRef}
            src={getMediaUrl(STUDIO_FILM.src)}
            poster={getMediaUrl(STUDIO_FILM.poster)}
            title={`Launch film v${version}`}
            variant={display === "pip" ? "compact" : "default"}
            onPlayingChange={(playing) =>
              setPlaying?.(playing, () => playerRef.current?.pause())
            }
          />
        ) : null}
      </ArtifactContent>
      {output && draft && display !== "pip" ? (
        <ArtifactFooter>
          <Button size="sm" variant="secondary" onPress={note}>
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
