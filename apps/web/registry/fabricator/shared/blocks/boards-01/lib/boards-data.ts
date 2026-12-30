import {
  addDays,
  type Board,
  type BoardCard,
  type BoardComment,
  type ChecklistItem,
  createCard,
  createId,
  toDay,
} from "@/registry/bases/__base__/blocks/boards-01/lib/boards-model"
import { type KanbanColumn } from "@/registry/bases/__base__/lib/kanban-model"
import { type PropertyFile } from "@/registry/bases/__base__/lib/property-model"

// The sample: one team's boards, with days counted from today so there's always
// something due. Your own come from lib/boards-api.ts.

export const ME = "ada"

export const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "12 people" },
  { id: "home", name: "Home", description: "Just you" },
]

const HOUR = 60 * 60_000

const portrait = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&auto=format&q=80`

export const PEOPLE = [
  {
    value: ME,
    label: "Ada Lovelace",
    image: portrait("1580489944761-15a19d654956"),
  },
  {
    value: "maya",
    label: "Maya Chen",
    image: portrait("1534528741775-53994a69daeb"),
  },
  {
    value: "daniel",
    label: "Daniel Okafor",
    image: portrait("1507003211169-0a1dd7228f2d"),
  },
  {
    value: "emma",
    label: "Emma Lindqvist",
    image: portrait("1438761681033-6461ffad8d80"),
  },
  {
    value: "nora",
    label: "Nora Ahmed",
    image: portrait("1544005313-94ddf0286df2"),
  },
  { value: "priya", label: "Priya Raman" },
]

export type BoardPerson = (typeof PEOPLE)[number]

/** Who someone is, by name even once they've left. */
export const getPerson = (id: string): BoardPerson =>
  PEOPLE.find(({ value }) => value === id) ?? {
    value: id,
    label: "Former member",
  }

export const LABEL_OPTIONS = [
  { value: "furniture", label: "Furniture", color: "orange" },
  { value: "paperwork", label: "Paperwork", color: "gray" },
  { value: "it", label: "IT", color: "blue" },
  { value: "people", label: "People", color: "green" },
  { value: "design", label: "Design", color: "purple" },
  { value: "decide", label: "To decide", color: "red" },
]

export type BoardBackground = {
  id: string
  name: string
  src: string
  thumbnail: string
}

const background = (
  id: string,
  name: string,
  photo: string
): BoardBackground => ({
  id,
  name,
  src: `https://images.unsplash.com/photo-${photo}?w=2000&h=1300&fit=crop&auto=format&q=75`,
  thumbnail: `https://images.unsplash.com/photo-${photo}?w=640&h=400&fit=crop&auto=format&q=70`,
})

/** The pictures a board can have behind it. */
export const BACKGROUNDS: readonly BoardBackground[] = [
  background("meeting-room", "Meeting room", "1497366811353-6870744d04b2"),
  background("beach", "Beach", "1507525428034-b723cf961d3e"),
  background("peaks", "Peaks at dusk", "1506905925346-21bda4d32df4"),
  background("library", "Library", "1481627834876-b7833e8f5570"),
  background("lake", "Lake", "1501785888041-af3ef285b470"),
  background("forest", "Forest", "1441974231531-c6227db76b6e"),
  background("valley", "Valley", "1464822759023-fed622ff2c3b"),
  background("kitchen", "Kitchen", "1600585152220-90363fe7e115"),
]

export const getBackground = (id: string | null) =>
  BACKGROUNDS.find((entry) => entry.id === id)

const picture = (photo: string, name: string): PropertyFile => ({
  id: photo,
  name,
  type: "image/jpeg",
  url: `https://images.unsplash.com/photo-${photo}?w=1600&h=900&fit=crop&auto=format&q=80`,
  thumbnail: `https://images.unsplash.com/photo-${photo}?w=640&h=360&fit=crop&auto=format&q=70`,
})

/** The first `done` are ticked. */
const steps = (done: number, ...texts: string[]): ChecklistItem[] =>
  texts.map((text, index) => ({ id: createId(), text, isDone: index < done }))

const lists = (...names: string[]): KanbanColumn[] =>
  names.map((name, index) => ({
    id: name.toLowerCase().replaceAll(" ", "-"),
    name,
    group: index === names.length - 1 ? "complete" : undefined,
  }))

export function createSampleBoards(now: Date): Board[] {
  const today = toDay(now)
  const day = (count: number) => addDays(today, count)
  const said = (
    hoursAgo: number,
    personId: string,
    text: string
  ): BoardComment => ({
    id: createId(),
    personId,
    at: now.getTime() - hoursAgo * HOUR,
    text,
  })
  const inList =
    (listId: string) =>
    (title: string, extra?: Partial<BoardCard>): BoardCard =>
      createCard(title, listId, extra)

  const todo = inList("to-do")
  const week = inList("this-week")
  const waiting = inList("waiting")
  const done = inList("done")

  return [
    {
      id: "office-move",
      name: "Office move",
      backgroundId: "meeting-room",
      isStarred: true,
      lists: [
        ...lists("To do", "This week", "Waiting", "Done").map((list) =>
          list.id === "this-week" ? { ...list, limit: 4 } : list
        ),
      ],
      cards: [
        week("Compare three movers", {
          labels: ["decide"],
          personIds: [ME, "daniel"],
          due: day(1),
          description:
            "Same list of rooms to all three, so the prices compare. Ask each one what happens if the lift is out.",
          checklist: steps(
            2,
            "Send the list of rooms",
            "Get the price from Harbour Movers",
            "Get the price from Two Vans",
            "Get the price from Northside",
            "Ask who insures the screens"
          ),
          comments: [
            said(
              26,
              "daniel",
              "Harbour can do the Saturday. The other two only do weekdays."
            ),
            said(
              3,
              "emma",
              "Saturday saves us a day of closed support. Worth 400 more to me."
            ),
          ],
        }),
        week("Desks people can raise", {
          labels: ["furniture", "decide"],
          personIds: ["nora"],
          due: day(3),
          files: [
            picture("1518455027359-f3f8164ba6bd", "Desk in the showroom.jpg"),
          ],
          checklist: steps(
            1,
            "Try them in the showroom",
            "Pick a wood",
            "Order 48"
          ),
          comments: [
            said(
              20,
              "nora",
              "The oak looks better in person than in the picture."
            ),
          ],
        }),
        week("Measure the lift", {
          labels: ["furniture"],
          personIds: ["daniel"],
          due: day(0),
          description:
            "The long table is 2.4 m. If it doesn't fit, it goes up the stairs in two parts.",
        }),
        todo("Plants for the second floor", {
          labels: ["design"],
          personIds: ["nora"],
          files: [picture("1485955900006-10f4d324d411", "Succulent.jpg")],
          checklist: steps(
            0,
            "Count the windows",
            "Ask who will water them",
            "Order"
          ),
        }),
        todo("Tell customers the new address", {
          labels: ["people"],
          personIds: ["maya", ME],
          due: day(9),
          checklist: steps(
            1,
            "Write the email",
            "Change the invoices",
            "Change the site",
            "Change the maps listing"
          ),
        }),
        todo("Signs for the meeting rooms", {
          labels: ["design"],
          personIds: ["maya"],
        }),
        todo("Seating plan, drawn with the teams", {
          labels: ["people"],
          personIds: ["emma"],
          due: day(12),
          comments: [
            said(
              50,
              "priya",
              "Support asked for a corner, away from the kitchen."
            ),
          ],
        }),
        waiting("Sign the lease", {
          labels: ["paperwork"],
          personIds: [ME],
          due: day(-1),
          description:
            "With the landlord since Monday. Chase on the phone: they don't read email.",
          files: [
            {
              id: "lease",
              name: "Lease, final.pdf",
              type: "application/pdf",
              size: 482_000,
              url: "#lease",
            },
          ],
          comments: [said(5, "emma", "They promised it for this morning.")],
        }),
        waiting("Internet at the new address", {
          labels: ["it"],
          personIds: ["priya"],
          due: day(6),
          checklist: steps(
            2,
            "Order the line",
            "Book the technician",
            "Test it on site"
          ),
        }),
        done("Book the date with the building", {
          labels: ["paperwork"],
          personIds: [ME],
        }),
        done("Choose the floor", {
          labels: ["decide"],
          personIds: ["emma", ME, "maya"],
          files: [picture("1524758631624-e2822e304c36", "Second floor.jpg")],
          comments: [said(210, "maya", "Second floor. The light wins.")],
        }),
        done("Cancel the old lease", {
          labels: ["paperwork"],
          personIds: ["emma"],
        }),
      ],
    },
    {
      id: "summer-offsite",
      name: "Summer offsite",
      backgroundId: "beach",
      isStarred: true,
      lists: lists("Ideas", "To book", "Booked"),
      cards: [
        createCard("Surf lesson for beginners", "ideas", {
          personIds: ["nora"],
        }),
        createCard("Dinner cooked together", "ideas", { personIds: ["emma"] }),
        createCard("An afternoon with nothing planned", "ideas", {
          personIds: ["maya"],
        }),
        createCard("House for 20, near the sea", "to-book", {
          labels: ["decide"],
          personIds: [ME, "emma"],
          due: day(4),
          checklist: steps(1, "Shortlist of three", "Vote", "Pay the deposit"),
        }),
        createCard("Trains for the Berlin team", "to-book", {
          personIds: ["priya"],
          due: day(15),
        }),
        createCard("The dates: June 11 to 13", "booked", { personIds: [ME] }),
      ],
    },
    {
      id: "website-launch",
      name: "Website launch",
      backgroundId: "peaks",
      isStarred: false,
      lists: lists("To do", "Doing", "Review", "Live"),
      cards: [
        createCard("Pictures of the new office", "to-do", {
          labels: ["design"],
          personIds: ["nora"],
          due: day(16),
        }),
        createCard("Redirect the old pages", "to-do", {
          labels: ["it"],
          personIds: ["daniel"],
        }),
        createCard("Pricing page", "doing", {
          labels: ["design"],
          personIds: ["maya"],
          due: day(5),
          checklist: steps(3, "Words", "Layout", "Phone", "Dark"),
        }),
        createCard("Customer stories", "review", {
          personIds: [ME],
          due: day(2),
          comments: [said(8, "maya", "Two are ready to read.")],
        }),
        createCard("Home page", "live", {
          labels: ["design"],
          personIds: ["maya"],
        }),
        createCard("New logo", "live", {
          labels: ["design"],
          personIds: ["nora"],
        }),
      ],
    },
    {
      id: "reading-club",
      name: "Reading club",
      backgroundId: "library",
      isStarred: false,
      lists: lists("Suggested", "Reading", "Read"),
      cards: [
        createCard("The Left Hand of Darkness", "suggested", {
          personIds: ["priya"],
        }),
        createCard("Piranesi", "suggested", { personIds: ["daniel"] }),
        createCard("The Design of Everyday Things", "reading", {
          personIds: [ME, "maya", "nora"],
          due: day(13),
          checklist: steps(
            2,
            "Chapters 1 and 2",
            "Chapter 3",
            "Chapter 4",
            "Chapter 5"
          ),
        }),
        createCard("Exhalation", "read", { personIds: ["emma"] }),
        createCard("Thinking in Systems", "read", { personIds: ["daniel"] }),
      ],
    },
    {
      id: "kitchen",
      name: "Kitchen wish list",
      backgroundId: "kitchen",
      isStarred: false,
      lists: lists("Wishes", "Agreed", "Bought"),
      cards: [
        createCard("A kettle that doesn't scream", "wishes", {
          personIds: ["daniel"],
        }),
        createCard("Bigger bin for paper", "agreed", { personIds: ["emma"] }),
        createCard("Coffee for the first month", "bought", {
          personIds: ["priya"],
        }),
      ],
    },
  ]
}
