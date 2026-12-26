import { type Stop } from "@/registry/bases/__base__/blocks/landing-03/lib/detour-model"

export const NAV_LINKS = [
  { label: "Dates", href: "#dates" },
  { label: "Friends", href: "#friends" },
  { label: "Offline", href: "#offline" },
  { label: "Price", href: "#price" },
]

export type StopDetails = Stop & { name: string; place: string; photo: string }

export const LEAVES_AT = 9 * 60
export const LEAVES_LATE_AT = 11 * 60 + 30
export const RAIN_UNTIL = 14 * 60

export const DAY: StopDetails[] = [
  {
    id: "cafe",
    name: "Breakfast in Graça",
    place: "Two custard tarts each",
    photo: "/media/landing/cafe.webp",
    minutes: 45,
    opens: 8 * 60,
    closes: 13 * 60,
  },
  {
    id: "beach",
    name: "Surf at Caparica",
    place: "Boards for two",
    photo: "/media/landing/beach.webp",
    minutes: 180,
    opens: 9 * 60,
    closes: 19 * 60,
    isOutdoors: true,
  },
  {
    id: "market",
    name: "Lunch at the market",
    place: "Ask for the sardines",
    photo: "/media/landing/market.webp",
    minutes: 60,
    opens: 12 * 60 + 30,
    closes: 15 * 60,
    isMeal: true,
  },
  {
    id: "tiles",
    name: "The tile cloister",
    place: "Tickets saved",
    photo: "/media/landing/tiles.webp",
    minutes: 120,
    opens: 10 * 60,
    closes: 18 * 60,
  },
  {
    id: "sunset",
    name: "Sunset from the wall",
    place: "Sun goes down 19:52",
    photo: "/media/landing/sunset.webp",
    minutes: 40,
    opens: 19 * 60,
    closes: 21 * 60,
    startsAt: 19 * 60 + 30,
  },
  {
    id: "dinner",
    name: "Dinner in Alfama",
    place: "Table for four",
    photo: "/media/landing/dinner.webp",
    minutes: 120,
    opens: 19 * 60,
    closes: 24 * 60,
    startsAt: 20 * 60 + 30,
  },
]

/** What a longer trip adds, a day at a time. */
export const TRIP_DAYS = [
  {
    title: "Get lost in Alfama",
    text: "Tram 28 up, your own feet down.",
    photo: "/media/landing/tram.webp",
    alt: "A yellow tram climbing a narrow street hung with laundry",
  },
  {
    title: "A day by the sea",
    text: "Twenty-five minutes by bus, boards waiting.",
    photo: "/media/landing/beach.webp",
    alt: "Two surfers carrying boards along a beach under cliffs",
  },
  {
    title: "Eat your way round",
    text: "The market first, then whatever you can manage.",
    photo: "/media/landing/market.webp",
    alt: "A cook handing a plate of grilled sardines over the counter",
  },
  {
    title: "Blue and white",
    text: "The cloister at ten, before the coaches.",
    photo: "/media/landing/tiles.webp",
    alt: "A quiet cloister lined with blue tiles",
  },
  {
    title: "Nothing until five",
    text: "Every long trip needs one of these.",
    photo: "/media/landing/cafe.webp",
    alt: "Custard tarts and coffee on a marble table by a window",
  },
  {
    title: "One last sunset",
    text: "The wall by the garden. Bring something to drink.",
    photo: "/media/landing/sunset.webp",
    alt: "Friends on a wall watching the sun set behind a bridge",
  },
]

export const FRIENDS = ["Marta", "Joel", "Inês"]

export const DINNERS = [
  {
    id: "ze",
    name: "Zé da Esquina",
    text: "Grilled fish, 6 min walk",
    votes: ["Marta"],
  },
  {
    id: "fado",
    name: "Casa do Fado",
    text: "Live music, 11 min walk",
    votes: ["Joel"],
  },
  {
    id: "horta",
    name: "Horta",
    text: "All vegetables, 4 min walk",
    votes: ["Inês"],
  },
]

export const LEGS = [
  {
    id: "walk",
    from: "Graça",
    to: "Santa Luzia",
    online: "9 min on foot, downhill",
    offline: "9 min on foot, downhill",
  },
  {
    id: "tram",
    from: "Santa Luzia",
    to: "Baixa",
    online: "Tram 28, next in 4 min",
    offline: "Tram 28, every 11 min",
  },
  {
    id: "ferry",
    from: "Baixa",
    to: "Cacilhas",
    online: "Ferry, boarding now",
    offline: "Ferry, 10 and 40 past the hour",
  },
]

export const QUESTIONS = [
  {
    id: "where",
    question: "Where does it work?",
    answer:
      "In 140 cities so far. Anywhere else you can still add your own places, and Detour orders them around opening hours and the weather.",
  },
  {
    id: "change",
    question: "Will it change my plans without asking?",
    answer:
      "No. It shows you the new day first, and one tap puts the old one back. Bookings with a time never move.",
  },
  {
    id: "friends",
    question: "Do my friends have to pay?",
    answer:
      "One person’s pass covers everyone on the trip. They join from a link and can vote without an account.",
  },
  {
    id: "battery",
    question: "What about my battery?",
    answer:
      "Detour checks where you are when you open it, and otherwise about once every ten minutes. You can turn that off and move the day along by hand.",
  },
]
