import {
  type FilmOutput,
  getPosterRatio,
  type PosterInput,
  type PosterOutput,
} from "@/registry/bases/__base__/blocks/studio-01/lib/studio-media"
import {
  type ChatReference,
  defineChatComponent,
} from "@/registry/bases/__base__/lib/chat-component-model"

// The studio's tools. Each definition is shared with the server, where it
// becomes the agent's tool; the renderers in studio-components are the app's
// own UI. Inputs are JSON Schema, which types as a plain record, so each
// renderer reads its input through the types in studio-media.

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

type StudioArtifact = { key: string; version: number }

/** A take, as a chip in the composer or on a message. */
export function getTakeReference(
  artifact: StudioArtifact | undefined,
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

/** A moment of the film. The chip adds the time: "Launch film v1 at 0:04". */
export function getMomentReference(
  artifact: StudioArtifact | undefined,
  seconds: number
): ChatReference[] {
  if (!artifact) return []
  const at = Math.floor(seconds)
  return [
    {
      kind: "artifact",
      id: `${artifact.key}@${artifact.version}~${at}`,
      label: `Launch film v${artifact.version}`,
      key: artifact.key,
      version: artifact.version,
      at,
    },
  ]
}
