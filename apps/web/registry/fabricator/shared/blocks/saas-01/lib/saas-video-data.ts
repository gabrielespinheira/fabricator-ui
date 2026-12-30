import { type PersonId } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"

// The videos on the customers' academy. Replace them with your own, and give
// each its file: the sample plays one trailer for all of them.

export type SaasVideoComment = { id: string; author: PersonId; text: string }

export type SaasVideo = {
  id: string
  title: string
  length: string
  views: string
  age: string
  description: string
  /** Its picture in lists, and its poster before it plays. */
  image: string
  chapters: { start: number; title: string }[]
}

export const VIDEO_SOURCE = {
  src: "https://fabricator.sharphaw.com/media/sintel-trailer.mp4",
}

export const VIDEOS: SaasVideo[] = [
  {
    id: "exporting",
    title: "Exporting large tables",
    length: "4:12",
    views: "1.2K views",
    age: "Yesterday",
    description:
      "Export tables of any size, and send them to your team every week.",
    image: "/media/saas/exporting.webp",
    chapters: [
      { start: 0, title: "The problem" },
      { start: 12, title: "Pick a table" },
      { start: 30, title: "Schedule it" },
    ],
  },
  {
    id: "release",
    title: "What is new in 2.8",
    length: "6:30",
    views: "3.4K views",
    age: "3 days ago",
    description: "Saved filters, faster search and a calmer inbox.",
    image: "/media/saas/release.webp",
    chapters: [
      { start: 0, title: "Saved filters" },
      { start: 16, title: "Search" },
      { start: 34, title: "Inbox" },
    ],
  },
  {
    id: "automation",
    title: "Set up your first automation",
    length: "8:05",
    views: "9.1K views",
    age: "2 weeks ago",
    description: "From a trigger to a tested workflow, step by step.",
    image: "/media/saas/automation.webp",
    chapters: [
      { start: 0, title: "Choose a trigger" },
      { start: 20, title: "Add steps" },
      { start: 38, title: "Test it" },
    ],
  },
  {
    id: "import",
    title: "Import customers from a sheet",
    length: "3:48",
    views: "5.7K views",
    age: "Last month",
    description: "Match columns once, and let the next import do itself.",
    image: "/media/saas/import.webp",
    chapters: [
      { start: 0, title: "Prepare the sheet" },
      { start: 22, title: "Match columns" },
    ],
  },
  {
    id: "roles",
    title: "Roles and permissions",
    length: "5:21",
    views: "2.2K views",
    age: "Last month",
    description: "Who can see, change and export what.",
    image: "/media/saas/roles.webp",
    chapters: [
      { start: 0, title: "The three roles" },
      { start: 25, title: "Guests" },
    ],
  },
]

/** What people said under a video, by its id. */
export const VIDEO_COMMENTS: Record<string, SaasVideoComment[]> = {
  exporting: [
    {
      id: "schedule",
      author: "sofia",
      text: "Our finance team will use the schedule. Thank you.",
    },
    {
      id: "chapter",
      author: "lucas",
      text: "The chapter on schedules is at 0:30.",
    },
  ],
}

/** The video to play: the one asked for, or the newest. */
export function getVideo(id: string | undefined) {
  return VIDEOS.find((video) => video.id === id) ?? VIDEOS[0]
}

/** What to watch after a video, or every match of a search. */
export function getOtherVideos(playing: SaasVideo | undefined, search = "") {
  const query = search.trim().toLowerCase()
  return VIDEOS.filter(({ id, title }) =>
    query ? title.toLowerCase().includes(query) : id !== playing?.id
  )
}
