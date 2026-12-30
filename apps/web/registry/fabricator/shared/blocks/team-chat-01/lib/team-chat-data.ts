import {
  ME,
  type Person,
  type Reaction,
  type Room,
  type TeamFile,
  type TeamMessage,
  type TimeFormat,
} from "@/registry/bases/__base__/blocks/team-chat-01/lib/team-chat-model"

// Sample people, channels and messages: the morning of a launch, after half an
// hour away. Your server's answer takes their place in lib/team-chat-api.

/** The moment the sample was written around: Tuesday, 9:58 AM. */
export const SAMPLE_NOW = Date.UTC(2026, 10, 24, 9, 58)

/** Fixed so the server and the browser print the same times. */
export const SAMPLE_TIME_FORMAT: TimeFormat = {
  locale: "en-US",
  timeZone: "UTC",
}

export const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "48 people" },
  { id: "northwind", name: "Northwind", description: "Guest" },
]

function portrait(id: string) {
  return `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&auto=format&q=80`
}

function picture(id: string) {
  return `https://images.unsplash.com/photo-${id}?w=960&h=640&fit=crop&auto=format&q=80`
}

export const ME_PERSON: Person = {
  id: ME,
  name: "Ada Lovelace",
  title: "Product lead",
  avatar: portrait("1580489944761-15a19d654956"),
  isActive: true,
  timeZone: "Europe/London",
  status: { emoji: "🚀", text: "Launch day" },
}

export const PEOPLE: Person[] = [
  ME_PERSON,
  {
    id: "maya",
    name: "Maya Chen",
    title: "Product designer",
    avatar: portrait("1534528741775-53994a69daeb"),
    isActive: true,
    timeZone: "America/New_York",
    status: { emoji: "🎧", text: "Heads down until noon" },
  },
  {
    id: "daniel",
    name: "Daniel Okafor",
    title: "Engineer, exports",
    avatar: portrait("1507003211169-0a1dd7228f2d"),
    isActive: true,
    timeZone: "Europe/London",
  },
  {
    id: "lucas",
    name: "Lucas Ferreira",
    title: "Engineering manager",
    avatar: portrait("1500648767791-00dcc994a43e"),
    isActive: false,
    timeZone: "Europe/Lisbon",
    status: { emoji: "🚆", text: "On the train" },
  },
  {
    id: "emma",
    name: "Emma Lindqvist",
    title: "Head of operations",
    avatar: portrait("1438761681033-6461ffad8d80"),
    isActive: true,
    timeZone: "Europe/Stockholm",
  },
  {
    id: "nora",
    name: "Nora Ahmed",
    title: "Brand designer",
    avatar: portrait("1544005313-94ddf0286df2"),
    isActive: true,
    timeZone: "Europe/Lisbon",
  },
  {
    id: "tom",
    name: "Tom Becker",
    title: "Sales",
    avatar: portrait("1472099645785-5658abf4ff4e"),
    isActive: false,
    timeZone: "Europe/Berlin",
    status: { emoji: "🌴", text: "Back on Thursday" },
  },
  {
    id: "priya",
    name: "Priya Raman",
    title: "Data analyst",
    isActive: true,
    timeZone: "Asia/Kolkata",
  },
]

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** A time on the sample's day, or that many days before it. */
function at(time: string, daysAgo = 0) {
  const [hour = 0, minute = 0] = time.split(":").map(Number)
  const today = Date.UTC(2026, 10, 24)
  return today - daysAgo * DAY + (hour * 60 + minute) * MINUTE
}

let count = 0

function say(
  authorId: string,
  sentAt: number,
  text: string,
  extra?: Partial<TeamMessage>
): TeamMessage {
  count += 1
  return { id: `m${count}`, authorId, sentAt, text, ...extra }
}

const react = (emoji: string, ...personIds: string[]): Reaction => ({
  emoji,
  personIds,
})

function photo(id: string, name: string, size: string): TeamFile {
  return { id, name, size, src: picture(id) }
}

const launch: Room = {
  id: "launch",
  kind: "channel",
  name: "launch",
  topic: "Exports 2.0 ships today. Go or no-go at 11:00",
  memberIds: ["maya", "daniel", "lucas", "emma", "nora", "tom", "priya"],
  lastReadAt: at("09:27"),
  messages: [
    say(
      "emma",
      at("16:05", 1),
      "Runbook for tomorrow is ready. Every step has one name next to it, so nobody has to ask who's on it.",
      {
        files: [
          { id: "runbook", name: "Exports 2.0 runbook.pdf", size: "240 KB" },
        ],
        reactions: [react("🙌", ME, "maya", "daniel"), react("✅", "lucas")],
      }
    ),
    say(
      ME,
      at("16:12", 1),
      "This is great. @tom can you tell your three accounts before we post anything?"
    ),
    say(
      "tom",
      at("16:20", 1),
      "Done, all three. Northwind asked whether scheduled exports are in. I said yes, please don't make me a liar 😅",
      {
        reactions: [react("😂", ME, "daniel", "nora")],
      }
    ),
    say("daniel", at("16:24", 1), "They're in."),
    say(
      "lucas",
      at("08:41"),
      "Morning. Staging has been clean all night: 1,204 exports, no failures. The slowest took 38 seconds, and that was the 2 million row one."
    ),
    say(
      "priya",
      at("08:52"),
      "Matches what I see. Yesterday the median was 4 seconds, last month it was 31.",
      {
        files: [photo("1551288049-bebda4e38f71", "Export times.png", "412 KB")],
        reactions: [react("🔥", "lucas", "daniel", ME), react("👀", "emma")],
      }
    ),
    say(
      ME,
      at("09:05"),
      "Those numbers go straight in the announcement. @nora is the picture ready?"
    ),
    say(
      "nora",
      at("09:14"),
      "Two versions. The one with the file going through the slot is the stronger one.",
      {
        files: [
          photo("1618005182384-a83a8bd57fbe", "Slot.png", "1.1 MB"),
          photo("1557672172-298e090bd0f1", "Stack.png", "980 KB"),
        ],
        threadReadAt: at("09:20"),
        replies: [
          say(
            ME,
            at("09:18"),
            "Slot, easily. Can the colour be a little calmer in dark mode?"
          ),
          say("nora", at("09:20"), "Yes. Ten minutes."),
          say(
            "maya",
            at("09:41"),
            "The slot is lovely. Try the darker violet from the empty states, it holds up on both."
          ),
          say(
            "nora",
            at("09:52"),
            "@me calmer version is in the folder. Dark mode finally looks intentional."
          ),
        ],
      }
    ),
    say(
      "maya",
      at("09:26"),
      "I moved the help article to 10:30 so it goes live with the post."
    ),
    say(
      "daniel",
      at("09:33"),
      "Heads up: exports over 5 million rows time out on the old plan. It's 11 customers.",
      {
        reactions: [react("👀", "emma", "lucas")],
        replies: [
          say("lucas", at("09:35"), "Is it the queue or the query?"),
          say(
            "daniel",
            at("09:36"),
            "The query. It sorts the whole table before it writes the first row."
          ),
          say(
            "lucas",
            at("09:44"),
            "Then stream it unsorted above a million rows and sort in the file. Nobody reads row 5,000,000 in order."
          ),
          say("daniel", at("09:49"), "Trying it now."),
        ],
      }
    ),
    say(
      "daniel",
      at("09:33") + 30_000,
      "They'd see a clear error, not a broken file."
    ),
    say(
      "emma",
      at("09:38"),
      "Do we hold for 11 customers? I'd rather tell those 11 today and ship."
    ),
    say(
      "maya",
      at("09:42"),
      "Agreed. I can put a line on the export screen for them. Here's how it reads:"
    ),
    say(
      "maya",
      at("09:43"),
      "“This export is larger than your plan can finish. We'll have it ready by Thursday, and we'll email you when it is.”",
      {
        reactions: [react("💯", "emma", "nora", "daniel")],
      }
    ),
    say(
      "priya",
      at("09:46"),
      "I have the list of the 11. Six of them export every Monday, so they won't hit it this week."
    ),
    say(
      "daniel",
      at("09:51"),
      "Streaming works. 5.2 million rows in 71 seconds on staging. I still want a second pair of eyes on it."
    ),
    say(
      "emma",
      at("09:53"),
      "@me it's your call: ship at 11 with the note, or wait for Daniel's fix to be reviewed?"
    ),
    say(
      "lucas",
      at("09:55"),
      "I can review from the train. Fifteen minutes if the tunnel is kind."
    ),
  ],
}

const design: Room = {
  id: "design",
  kind: "channel",
  name: "design",
  topic: "Work in progress welcome",
  memberIds: ["maya", "nora"],
  lastReadAt: at("09:10"),
  messages: [
    say(
      "nora",
      at("11:20", 1),
      "New empty states are in the file. The violet is one step darker than the buttons, on purpose."
    ),
    say(ME, at("11:42", 1), "The one for no results made me smile.", {
      reactions: [react("💜", "nora", "maya")],
    }),
    say(
      "maya",
      at("09:02"),
      "Can someone look at the settings page on a phone? The two columns fight.",
      {
        threadReadAt: at("09:10"),
        replies: [
          say(ME, at("09:05"), "Which phone?"),
          say("maya", at("09:06"), "The small one. It's always the small one."),
        ],
      }
    ),
    say(
      "nora",
      at("09:30"),
      "Looked. Stack them below 480 and drop the icons, they're only decoration there."
    ),
    say("maya", at("09:34"), "Oh, that's so much better.", {
      files: [
        photo(
          "1586717791821-3f44a563fa4c",
          "Settings on a phone.png",
          "388 KB"
        ),
      ],
    }),
  ],
}

const support: Room = {
  id: "support",
  kind: "channel",
  name: "support",
  topic: "Questions from customers that need one of us",
  memberIds: ["daniel", "emma", "tom", "priya"],
  lastReadAt: at("09:40"),
  messages: [
    say(
      "emma",
      at("15:10", 1),
      "Northwind can't find scheduled exports. Is it behind a flag?"
    ),
    say("daniel", at("15:14", 1), "It was. It's on for everyone now."),
    say(ME, at("15:20", 1), "I'll write to them.", { status: "failed" }),
  ],
}

const coffee: Room = {
  id: "coffee",
  kind: "channel",
  name: "coffee",
  topic: "Anything but work",
  memberIds: ["maya", "daniel", "lucas", "emma", "nora", "tom", "priya"],
  lastReadAt: at("17:00", 1),
  isMuted: true,
  messages: [
    say(
      "tom",
      at("18:02", 1),
      "Leaving you with the sea and the launch. Good luck!",
      {
        files: [photo("1507525428034-b723cf961d3e", "The sea.jpg", "2.4 MB")],
        reactions: [react("🌊", "maya", "emma"), react("😭", "daniel")],
      }
    ),
    say(
      "lucas",
      at("08:15"),
      "The café on the corner has cardamom buns again. This is not a drill."
    ),
  ],
}

const planning: Room = {
  id: "leads-q1",
  kind: "channel",
  name: "leads-q1-planning-and-budget",
  topic: "Q1 plan, due 4 December",
  isPrivate: true,
  memberIds: ["emma", "lucas"],
  lastReadAt: at("18:00", 1),
  messages: [
    say(
      "emma",
      at("14:30", 4),
      "Budget sheet is open for comments until Friday."
    ),
    say(
      ME,
      at("14:52", 4),
      "Mine are in. The only real question is the second data hire."
    ),
  ],
}

const announcements: Room = {
  id: "announcements",
  kind: "channel",
  name: "announcements",
  topic: "One post a week, at most",
  memberIds: ["maya", "daniel", "lucas", "emma", "nora", "tom", "priya"],
  lastReadAt: SAMPLE_NOW,
  messages: [],
}

const direct = (
  personId: string,
  name: string,
  lastReadAt: number,
  messages: TeamMessage[]
): Room => ({
  id: `dm-${personId}`,
  kind: "direct",
  name,
  memberIds: [personId],
  lastReadAt,
  messages,
})

const directs = [
  direct("maya", "Maya Chen", at("09:20"), [
    say(
      "maya",
      at("17:20", 1),
      "Do you have five minutes for the export screen tomorrow?"
    ),
    say(ME, at("17:24", 1), "After the go or no-go. Remind me if I forget?"),
    say(
      "maya",
      at("09:47"),
      "Reminding you early. Also: nervous, in a good way."
    ),
    say(
      "maya",
      at("09:47") + 40_000,
      "Is the note for the 11 customers too apologetic?"
    ),
  ]),
  direct("daniel", "Daniel Okafor", at("09:55"), [
    say(
      "daniel",
      at("09:01"),
      "If the review drags on, I'd rather ship without the fix than with a rushed one."
    ),
    say(ME, at("09:03"), "Same. Thank you for saying it first.", {
      reactions: [react("🤝", "daniel")],
    }),
  ]),
  direct("emma", "Emma Lindqvist", at("16:40", 1), [
    say(
      "emma",
      at("16:30", 1),
      "You're presenting at the all-hands on Thursday, right?"
    ),
    say(ME, at("16:38", 1), "Yes. Ten minutes, no slides."),
  ]),
  direct("lucas", "Lucas Ferreira", at("12:10", 5), [
    say("lucas", at("12:04", 5), "Offer went out to the data engineer 🎉"),
    say(ME, at("12:09", 5), "Fingers crossed."),
  ]),
]

export const ROOMS: Room[] = [
  launch,
  design,
  support,
  announcements,
  planning,
  coffee,
  ...directs,
]

type SampleReply = { authorId: string; text: string }

/** What people answer, in turn, when you write in a room or a thread. */
export const SAMPLE_REPLIES: Record<string, SampleReply[]> = {
  launch: [
    { authorId: "emma", text: "Clear. I'll tell the 11 customers now." },
    { authorId: "daniel", text: "Works for me. The review is up." },
    { authorId: "nora", text: "Then the picture goes out at 11 sharp." },
  ],
  design: [{ authorId: "maya", text: "Noted, changing it now." }],
  support: [{ authorId: "daniel", text: "On it." }],
  announcements: [{ authorId: "emma", text: "Saving this one 🎉" }],
  "dm-maya": [
    { authorId: "maya", text: "Good. I'll stop rewriting it then." },
    { authorId: "maya", text: "See you at 11." },
  ],
  "dm-daniel": [{ authorId: "daniel", text: "👍 Back to the review." }],
  "dm-emma": [{ authorId: "emma", text: "Perfect, thank you." }],
  "dm-lucas": [{ authorId: "lucas", text: "Tunnel. One minute." }],
  thread: [
    { authorId: "nora", text: "Perfect, exporting the final one." },
    { authorId: "daniel", text: "Makes sense, thanks." },
  ],
}

/** What arrives on its own while you read. */
export const SAMPLE_ARRIVALS = [
  {
    after: 25_000,
    roomId: "design",
    authorId: "nora",
    text: "@me when the launch is out, can we look at the pricing page?",
  },
  {
    after: 60_000,
    roomId: "launch",
    authorId: "lucas",
    text: "Out of the tunnel. Daniel's change is approved.",
  },
]
