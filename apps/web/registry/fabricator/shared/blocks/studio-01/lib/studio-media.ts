// What the studio's components read: the inputs and outputs their
// definitions describe, and the sample media that stands in for renders.

export type PosterAspect = "3:4" | "1:1" | "16:9"

export type PosterInput = {
  prompt?: string
  count?: number
  aspect?: PosterAspect
}

/** Each take names one of the sample photos. */
export type PosterOutput = { takes: string[] }

export type FilmInput = { title?: string; notes?: string[] }

export type FilmOutput = { seconds: number }

export const POSTER_PHOTOS = [
  "1507525428034-b723cf961d3e",
  "1470071459604-3b5ec3a7fe05",
  "1519681393784-d120267933ba",
  "1501785888041-af3ef285b470",
]

export function getPosterPhoto(id: string, width: number) {
  return `https://images.unsplash.com/photo-${id}?w=${width}&q=80&auto=format&fit=crop`
}

export const STUDIO_FILM = {
  title: "Fabricator launch",
  src: "/media/sintel-trailer.mp4",
  poster: "/media/sintel-trailer.jpg",
  seconds: 52,
}

export const POSTER_ASPECTS: Record<string, PosterAspect> = {
  Portrait: "3:4",
  Square: "1:1",
  Wide: "16:9",
}

/** Which beat of the story a message asks for. */
export function getStudioIntent(text: string) {
  if (/press kit|export/i.test(text)) return "press-kit" as const
  if (/film v\d|at \d+:\d\d|logo|late|faster|slower/i.test(text))
    return "revise-film" as const
  if (/film|video/i.test(text)) return "film" as const
  if (/take \d|continue/i.test(text)) return "chose-take" as const
  return "posters" as const
}
