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

/** What "More like this" makes: the same light, new places. */
export const MORE_POSTER_PHOTOS = [
  "1469474968028-56623f02e42e",
  "1441974231531-c6227db76b6e",
  "1506744038136-46273834b3fb",
  "1472214103451-9374bd1c798e",
]

/** Takes sit in one row to compare at a glance; wide ones two by two. */
export function getPosterColumns({ aspect = "3:4", count = 4 }: PosterInput) {
  return aspect === "16:9" ? Math.min(2, count) : count
}

/** The shape of every take together: "12 / 4" for four portraits in a row. */
export function getPosterRatio(input: PosterInput) {
  const { aspect = "3:4", count = 4 } = input
  const [width = 3, height = 4] = aspect.split(":").map(Number)
  const columns = getPosterColumns(input)
  return `${width * columns} / ${height * Math.ceil(count / columns)}`
}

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
  if (/more like/i.test(text)) return "more-posters" as const
  if (/take \d|continue/i.test(text)) return "chose-take" as const
  return "posters" as const
}
