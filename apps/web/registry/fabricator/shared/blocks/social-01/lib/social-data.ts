import type {
  SocialAlert,
  SocialChat,
  SocialLibrary,
  SocialMedia,
  SocialPerson,
  SocialPost,
  SocialTrend,
} from "@/registry/bases/__base__/blocks/social-01/lib/social-model"

// The sample: a dozen people and what they posted, with times counted back
// from now. Every clip is openly licensed (public/media/README.md). Your own
// come from lib/social-api.ts.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const portrait = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&auto=format&q=80`

/** A picture cut to a shape: wide unless it says otherwise. */
function photo(
  id: string,
  alt: string,
  [width, height]: [number, number] = [1280, 960]
): SocialMedia {
  return {
    id,
    kind: "image",
    src: `https://images.unsplash.com/photo-${id}?w=${width}&h=${height}&fit=crop&auto=format&q=80`,
    alt,
    width,
    height,
  }
}

const CLIPS = "/media/video/"

function clip(id: string, alt: string, duration: number): SocialMedia {
  return {
    id,
    kind: "video",
    src: `${CLIPS}${id}.mp4`,
    poster: `${CLIPS}${id}.jpg`,
    alt,
    width: 1280,
    height: 720,
    duration,
  }
}

export const ME: SocialPerson = {
  id: "ada",
  name: "Ada Lovelace",
  handle: "ada",
  image: portrait("1580489944761-15a19d654956"),
  about: "Product at Acme. Notes on engines, analytical and otherwise.",
  followers: 1_842,
  following: 214,
}

export const PEOPLE: SocialPerson[] = [
  ME,
  {
    id: "maya",
    name: "Maya Chen",
    handle: "maya",
    image: portrait("1534528741775-53994a69daeb"),
    about: "Designing the quiet parts of software at Acme.",
    followers: 12_400,
    following: 318,
  },
  {
    id: "lucas",
    name: "Lucas Ferreira",
    handle: "lucasf",
    image: portrait("1500648767791-00dcc994a43e"),
    about: "Engineering at Acme, trams in Lisbon.",
    followers: 3_910,
    following: 402,
  },
  {
    id: "daniel",
    name: "Daniel Okafor",
    handle: "danielo",
    image: portrait("1507003211169-0a1dd7228f2d"),
    about: "I answer support tickets and cook for too many people.",
    followers: 2_260,
    following: 187,
  },
  {
    id: "emma",
    name: "Emma Lindqvist",
    handle: "emmal",
    image: portrait("1438761681033-6461ffad8d80"),
    about: "Operations. Checklists that people finish.",
    followers: 8_730,
    following: 96,
  },
  {
    id: "tom",
    name: "Tom Becker",
    handle: "tombecker",
    image: portrait("1472099645785-5658abf4ff4e"),
    about: "Sales, but I read the changelog first.",
    followers: 940,
    following: 512,
  },
  {
    id: "nora",
    name: "Nora Ahmed",
    handle: "nora",
    image: portrait("1544005313-94ddf0286df2"),
    about: "Brand and letterforms. Currently drawing the number 7.",
    followers: 21_600,
    following: 260,
  },
  {
    id: "priya",
    name: "Priya Raman",
    handle: "priyar",
    about: "Data analyst. The median is my favourite average.",
    followers: 5_480,
    following: 143,
  },
  {
    id: "sofia",
    name: "Sofia Marques",
    handle: "sofiam",
    image: portrait("1494790108377-be9c29b29330"),
    about: "Head of product at Northwind.",
    followers: 17_200,
    following: 377,
  },
  {
    id: "field-camera",
    name: "Field Camera",
    handle: "fieldcamera",
    image: "/media/video/mountain-lion-den.jpg",
    about: "Animals, left alone and filmed.",
    followers: 86_300,
    following: 12,
  },
  {
    id: "open-cinema",
    name: "Open Cinema",
    handle: "opencinema",
    image: "/media/video/big-buck-bunny.jpg",
    about: "Animated films whose makers gave away every file.",
    followers: 412_000,
    following: 48,
  },
  {
    // Long on purpose: a name and handle that don't fit anywhere.
    id: "society",
    name: "The International Society for the Preservation of Paper Timetables",
    handle: "paper_timetable_preservation",
    about: "Departures, arrivals and the staples that hold them together.",
    followers: 1_120,
    following: 1_119,
  },
]

export const TRENDS: SocialTrend[] = [
  { tag: "#launch", about: "Technology", posts: 2_481 },
  { tag: "#typography", about: "Design", posts: 1_306 },
  { tag: "#lisbon", about: "Travel", posts: 9_724 },
  { tag: "#fieldnotes", about: "Nature", posts: 864 },
  { tag: "#cooking", about: "Food", posts: 31_200 },
]

type Sample = Omit<SocialPost, "at" | "replies"> & {
  /** Minutes before now. */
  ago: number
}

const FEED: Sample[] = [
  {
    id: "export-fix",
    authorId: "maya",
    ago: 24,
    text: "Shipped the export fix. A 40,000 row file used to take three minutes and a coffee. It now takes four seconds and you’ll have to find another reason to stand up. #launch",
    media: [
      photo("1551288049-bebda4e38f71", "A dashboard with charts on a laptop"),
      photo(
        "1586717791821-3f44a563fa4c",
        "Wireframes drawn on a tablet beside a keyboard"
      ),
    ],
    reposts: 34,
    likes: 486,
    views: 12_900,
  },
  {
    id: "tram-28",
    authorId: "lucas",
    ago: 51,
    text: "Tram 28 waited for a cat this morning. Nobody on board complained. #lisbon",
    media: [
      photo(
        "1585208798174-6cedd86e019a",
        "A yellow tram climbing a street between old buildings",
        [1280, 1440]
      ),
    ],
    reposts: 112,
    likes: 2_340,
    views: 48_100,
  },
  {
    id: "lunch-poll",
    authorId: "daniel",
    ago: 95,
    text: "Thirty people are coming on Friday and I can carry one pot. What’s in it?",
    poll: {
      endsAt: 21 * HOUR,
      options: [
        { id: "jollof", label: "Jollof rice", votes: 418 },
        { id: "chili", label: "Chili", votes: 203 },
        { id: "dal", label: "Dal", votes: 266 },
        { id: "sandwiches", label: "Thirty sandwiches", votes: 91 },
      ],
    },
    reposts: 8,
    likes: 154,
    views: 6_020,
  },
  {
    id: "den",
    authorId: "field-camera",
    repostedBy: "emma",
    ago: 3 * 60,
    text: "Four kittens, five weeks old. We were out of the den before their mother was back. #fieldnotes",
    media: [
      clip("mountain-lion-den", "Four mountain lion kittens in a den", 30),
    ],
    reposts: 1_204,
    likes: 21_700,
    views: 348_900,
  },
  {
    id: "seven",
    authorId: "nora",
    ago: 4 * 60 + 12,
    text: "Day nine of drawing the number 7. It has two lines. I’ve moved one of them back to where it was on day two. #typography",
    reposts: 61,
    likes: 1_890,
    views: 27_400,
  },
  {
    id: "median",
    authorId: "priya",
    ago: 5 * 60,
    text: "The average reply time was 6 hours. The median was 9 minutes. One person, on a boat, replied after 11 days.\n\nAlways ask about the boat.",
    reposts: 240,
    likes: 4_120,
    views: 90_300,
  },
  {
    id: "offsite-photos",
    authorId: "sofia",
    ago: 7 * 60,
    text: "Two days, one city, no slides. Thank you @lucasf for the walking route and @danielo for ordering for everyone. #lisbon",
    media: [
      photo("1580323956656-26bbb1206e34", "Red rooftops down to the river"),
      photo(
        "1548707309-dcebeab9ea9b",
        "A wide square with a triumphal arch under a blue sky"
      ),
      photo(
        "1414235077428-338989a2e8c0",
        "A plated dinner with wine glasses on a dark table"
      ),
      photo(
        "1517457373958-b7bdd4587205",
        "People at an evening party under string lights"
      ),
    ],
    reposts: 19,
    likes: 731,
    views: 15_800,
  },
  {
    id: "checklist",
    authorId: "emma",
    ago: 9 * 60,
    text: "A checklist nobody finishes is a wish list. Ours went from 31 steps to 7, and for the first time the seventh step has a tick next to it.",
    reposts: 88,
    likes: 1_210,
    views: 22_600,
  },
  {
    id: "quote-median",
    authorId: "tom",
    ago: 10 * 60,
    text: "I was the boat.",
    quoteOf: "median",
    reposts: 310,
    likes: 9_840,
    views: 121_000,
  },
  {
    id: "timetable",
    authorId: "society",
    ago: 12 * 60,
    text: "The 1974 winter edition has been found in a drawer in Porto. Both staples are original.",
    reposts: 402,
    likes: 3_050,
    views: 41_700,
  },
  {
    id: "desk",
    authorId: "maya",
    ago: 14 * 60,
    text: "New rule for the design room: if a label needs a tooltip, rewrite the label.",
    media: [
      photo("1518455027359-f3f8164ba6bd", "A tidy desk with a lamp and plant"),
    ],
    reposts: 73,
    likes: 1_460,
    views: 19_900,
  },
  {
    id: "llama",
    authorId: "open-cinema",
    ago: 16 * 60,
    text: "A llama, a road and no plan. Every file of this film is free to open, change and learn from.",
    media: [clip("llama-drama", "A cartoon llama beside an empty road", 58)],
    reposts: 2_310,
    likes: 48_200,
    views: 1_284_000,
  },
  {
    id: "slot",
    authorId: "nora",
    ago: 19 * 60,
    text: "Two covers, one afternoon. The left one was a mistake I decided to keep.",
    media: [
      photo("1618005182384-a83a8bd57fbe", "Folded violet and blue shapes"),
      photo("1557672172-298e090bd0f1", "Layers of swirling orange and pink"),
    ],
    reposts: 95,
    likes: 2_030,
    views: 30_200,
  },
  {
    id: "queue",
    authorId: "daniel",
    ago: 22 * 60,
    text: "Support queue at 9:00: 41. At 17:00: 0. At 17:01: “quick question”.",
    reposts: 128,
    likes: 3_480,
    views: 52_700,
  },
  {
    id: "keys",
    authorId: "lucas",
    ago: 26 * 60,
    text: "This app has keys. J and K move between posts, L likes, R replies, N writes a new one. Your mouse can rest.",
    reposts: 44,
    likes: 912,
    views: 14_100,
  },
  {
    id: "sea",
    authorId: "sofia",
    ago: 29 * 60,
    text: "Roadmap review, take two.",
    media: [
      photo(
        "1507525428034-b723cf961d3e",
        "A calm sea on a sandy beach",
        [1600, 900]
      ),
    ],
    reposts: 12,
    likes: 640,
    views: 11_300,
  },
  {
    id: "plant",
    authorId: "emma",
    ago: 33 * 60,
    text: "The office plant has outlived four roadmaps. We’ve asked it to join planning.",
    media: [
      photo(
        "1485955900006-10f4d324d411",
        "A succulent in a small pot",
        [1080, 1080]
      ),
    ],
    reposts: 57,
    likes: 1_770,
    views: 24_800,
  },
  {
    id: "changelog",
    authorId: "tom",
    ago: 36 * 60,
    text: "Read a customer the changelog over the phone today. All of it. They bought the big plan to make me stop. #launch",
    reposts: 206,
    likes: 5_210,
    views: 77_400,
  },
  {
    id: "meeting-poll",
    authorId: "priya",
    ago: 40 * 60,
    text: "Meetings that could have been a chart: how many did you sit in this week?",
    poll: {
      endsAt: -2 * HOUR,
      options: [
        { id: "none", label: "None", votes: 212 },
        { id: "some", label: "One to three", votes: 1_090 },
        { id: "lost", label: "I’m in one now", votes: 1_874 },
      ],
    },
    reposts: 77,
    likes: 1_320,
    views: 29_600,
  },
  {
    id: "orbit",
    authorId: "field-camera",
    ago: 45 * 60,
    text: "The coast at night, from 400 kilometres up. The dark part is also people, asleep. #fieldnotes",
    media: [
      clip(
        "coast-from-orbit",
        "City lights along a coast, seen from orbit",
        45
      ),
    ],
    reposts: 903,
    likes: 14_900,
    views: 240_000,
  },
  {
    id: "cafe",
    authorId: "daniel",
    ago: 49 * 60,
    text: "The new café has long tables, good light and one plug. Meetings there end on time. #cooking",
    media: [
      photo(
        "1555396273-367ea4eb4db5",
        "A bright café with tall windows and long wooden tables",
        [1600, 1000]
      ),
    ],
    reposts: 21,
    likes: 580,
    views: 9_870,
  },
  {
    id: "names",
    authorId: "maya",
    ago: 55 * 60,
    text: "We renamed “Preferences”, “Options” and “Configuration” to “Settings”. Three meetings, one word, no complaints.",
    reposts: 301,
    likes: 6_420,
    views: 88_100,
  },
  {
    id: "wireframe",
    authorId: "nora",
    ago: 60 * 60,
    text: "Pencil first. It has the best undo: turning the page.",
    media: [
      photo(
        "1581291518857-4e27b48ff24e",
        "A hand sketching wireframes on paper"
      ),
    ],
    reposts: 66,
    likes: 1_540,
    views: 20_300,
  },
  {
    id: "deploy",
    authorId: "lucas",
    ago: 66 * 60,
    text: "Deployed on a Friday. Nothing happened. We’ve decided not to talk about it. #launch",
    reposts: 418,
    likes: 8_930,
    views: 133_000,
  },
]

const REPLIES: Sample[] = [
  {
    id: "export-1",
    replyTo: "export-fix",
    authorId: "tom",
    ago: 20,
    text: "I had plans for those three minutes.",
    reposts: 2,
    likes: 94,
    views: 2_100,
  },
  {
    id: "export-2",
    replyTo: "export-fix",
    authorId: "sofia",
    ago: 18,
    text: "Our finance team just sent a message in capital letters. They’re happy.",
    reposts: 1,
    likes: 61,
    views: 1_840,
  },
  {
    id: "export-3",
    replyTo: "export-1",
    authorId: "maya",
    ago: 16,
    text: "There’s a setting to add them back. There isn’t. But there could be.",
    reposts: 0,
    likes: 40,
    views: 960,
  },
  {
    id: "tram-1",
    replyTo: "tram-28",
    authorId: "emma",
    ago: 44,
    text: "Was the cat on the timetable?",
    reposts: 3,
    likes: 210,
    views: 5_300,
  },
  {
    id: "tram-2",
    replyTo: "tram-28",
    authorId: "society",
    ago: 41,
    text: "It appears in the 1974 winter edition as a footnote.",
    reposts: 58,
    likes: 1_460,
    views: 17_900,
  },
  {
    id: "lunch-1",
    replyTo: "lunch-poll",
    authorId: "lucas",
    ago: 80,
    text: "Voting for sandwiches so you have to make thirty of them.",
    reposts: 0,
    likes: 33,
    views: 840,
  },
  {
    id: "seven-1",
    replyTo: "seven",
    authorId: "ada",
    ago: 4 * 60,
    text: "Mine has always been a 1 in a hurry.",
    reposts: 4,
    likes: 128,
    views: 3_020,
  },
  {
    id: "seven-2",
    replyTo: "seven-1",
    authorId: "nora",
    ago: 3 * 60 + 40,
    text: "That’s day ten sorted, thank you.",
    reposts: 0,
    likes: 52,
    views: 1_270,
  },
  {
    id: "median-1",
    replyTo: "median",
    authorId: "daniel",
    ago: 4 * 60 + 30,
    text: "I’d like to speak to the boat.",
    reposts: 6,
    likes: 388,
    views: 9_100,
  },
  {
    id: "checklist-1",
    replyTo: "checklist",
    authorId: "priya",
    ago: 8 * 60,
    text: "What was step 31?",
    reposts: 0,
    likes: 45,
    views: 1_900,
  },
  {
    id: "checklist-2",
    replyTo: "checklist-1",
    authorId: "emma",
    ago: 7 * 60 + 50,
    text: "“Review the checklist.”",
    reposts: 11,
    likes: 602,
    views: 8_800,
  },
  {
    id: "names-1",
    replyTo: "names",
    authorId: "ada",
    ago: 54 * 60,
    text: "I’m keeping the old meeting invites as a souvenir.",
    reposts: 1,
    likes: 87,
    views: 2_400,
  },
]

const MINE: Sample[] = [
  {
    id: "mine-notes",
    authorId: "ada",
    ago: 6 * 60,
    text: "Wrote the release notes before the release. The release is now based on a true story. #launch",
    reposts: 14,
    likes: 214,
    views: 5_100,
  },
]

const ARRIVING: Omit<Sample, "ago">[] = [
  {
    id: "new-tom",
    authorId: "tom",
    text: "Somebody asked if the export is broken because it finished too fast. #launch",
    reposts: 3,
    likes: 41,
    views: 620,
  },
  {
    id: "new-nora",
    authorId: "nora",
    text: "Day ten. The 7 is leaning. I’m letting it.",
    media: [
      photo(
        "1561070791-2526d30994b5",
        "Printed colour swatches beside a phone"
      ),
    ],
    reposts: 5,
    likes: 77,
    views: 900,
  },
  {
    id: "new-daniel",
    authorId: "daniel",
    text: "Update: I now own a second pot. #cooking",
    reposts: 1,
    likes: 29,
    views: 380,
  },
  {
    id: "new-emma",
    authorId: "emma",
    text: "The seventh step has been ticked twice today. Investigating.",
    reposts: 2,
    likes: 36,
    views: 510,
  },
]

function toPosts(samples: readonly Sample[], now: number): SocialPost[] {
  return samples.map(({ ago, poll, ...sample }) => ({
    ...sample,
    at: now - ago * MINUTE,
    poll: poll && { ...poll, endsAt: now + poll.endsAt },
    replies: REPLIES.filter(({ replyTo }) => replyTo === sample.id).length,
  }))
}

export function createSamplePosts(now: number) {
  const feed = toPosts(FEED, now)
  const mine = toPosts(MINE, now)
  return [...feed.slice(0, 5), ...mine, ...feed.slice(5)].concat(
    toPosts(REPLIES, now)
  )
}

/** Older posts, a page at a time. The sample goes round again. */
export function createOlderPosts(now: number, page: number): SocialPost[] {
  const older = FEED.filter(({ poll, quoteOf }) => !poll && !quoteOf)
  return toPosts(older, now).map((post, index) => ({
    ...post,
    id: `${post.id}-${page}`,
    at: post.at - page * 3 * DAY - index * MINUTE,
    repostedBy: undefined,
    replies: 0,
  }))
}

/** What the others post while you're here, one at a time. */
export function createArrivingPost(now: number, index: number) {
  const sample = ARRIVING[index]
  return sample ? { ...sample, at: now, replies: 0 } : null
}

export function createSampleLibrary(now: number): SocialLibrary {
  return {
    following: ["maya", "lucas", "daniel", "emma", "nora", "priya"],
    muted: [],
    liked: ["tram-28", "seven-2", "names"],
    reposted: ["export-fix"],
    saved: ["checklist", "wireframe", "median"],
    votes: {},
    alertsSeenAt: now - 5 * HOUR,
  }
}

export function createSampleAlerts(now: number): SocialAlert[] {
  return [
    {
      id: "a1",
      kind: "like",
      at: now - 12 * MINUTE,
      personIds: ["maya", "sofia", "tom"],
      others: 9,
      postId: "mine-notes",
    },
    {
      id: "a2",
      kind: "follow",
      at: now - 2 * HOUR,
      personIds: ["society"],
      others: 0,
    },
    {
      id: "a3",
      kind: "reply",
      at: now - 3 * HOUR - 40 * MINUTE,
      personIds: ["nora"],
      others: 0,
      postId: "seven-2",
    },
    {
      id: "a4",
      kind: "repost",
      at: now - 6 * HOUR,
      personIds: ["lucas", "emma"],
      others: 0,
      postId: "mine-notes",
    },
    {
      id: "a5",
      kind: "like",
      at: now - 2 * DAY,
      personIds: ["maya"],
      others: 86,
      postId: "names-1",
    },
  ]
}

export function createSampleChats(now: number): SocialChat[] {
  const message = (id: string, isMine: boolean, ago: number, text: string) => ({
    id,
    isMine,
    text,
    at: now - ago * MINUTE,
  })
  return [
    {
      personId: "maya",
      unread: 2,
      messages: [
        message("m1", false, 190, "Is the export post too smug?"),
        message("m2", true, 184, "It’s exactly smug enough."),
        message(
          "m3",
          false,
          21,
          "It’s doing numbers. Small ones, but numbers."
        ),
        message("m4", false, 20, "Can you reply to finance? They’re shouting."),
      ],
    },
    {
      personId: "daniel",
      unread: 0,
      messages: [
        message("d1", false, 26 * 60, "Friday, one o’clock. Bring a bowl."),
        message("d2", true, 25 * 60, "Bringing two in case the first is good."),
      ],
    },
    {
      personId: "nora",
      unread: 0,
      messages: [
        message("n1", true, 50 * 60, "Which 7 are we on?"),
        message("n2", false, 49 * 60, "The one after the good one."),
      ],
    },
  ]
}
