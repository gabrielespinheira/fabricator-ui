import type {
  VideoChannel,
  VideoComment,
  VideoItem,
  VideoLibrary,
  VideoPerson,
} from "@/registry/bases/__base__/blocks/video-01/lib/video-model"

// The sample: five channels and what they posted, with dates counted back from
// today. Every clip is public domain or openly licensed, and its credit shows
// in the description. Your own come from lib/video-api.ts.

const HOUR = 60 * 60_000
const DAY = 24 * HOUR

const portrait = (id: string) =>
  `https://images.unsplash.com/photo-${id}?w=160&h=160&fit=crop&auto=format&q=80`

export const ME: VideoPerson = {
  name: "Ada Lovelace",
  image: portrait("1580489944761-15a19d654956"),
}

export const CHANNELS: VideoChannel[] = [
  {
    id: "open-cinema",
    name: "Open Cinema",
    image: "/media/video/big-buck-bunny.jpg",
    about: "Animated films whose makers gave away every file.",
    subscribers: 412_000,
  },
  {
    id: "field-camera",
    name: "Field Camera",
    image: "/media/video/mountain-lion-den.jpg",
    about: "Animals, left alone and filmed.",
    subscribers: 86_300,
  },
  {
    id: "above",
    name: "Above",
    image: "/media/video/coast-from-orbit.jpg",
    about: "The planet from 400 kilometres up.",
    subscribers: 1_240_000,
  },
  {
    id: "slow-hands",
    name: "Slow Hands",
    image: "/media/video/pottery-wheel.jpg",
    about: "People who make things, at the speed they make them.",
    subscribers: 23_700,
  },
  {
    id: "minute-outside",
    name: "A Minute Outside",
    image: "/media/video/short-stream.jpg",
    about: "Water, mostly.",
    subscribers: 9_150,
  },
]

const CC_BY_3 = "CC BY 3.0"

export function createSampleVideos(now: number): VideoItem[] {
  return [
    {
      id: "llama-drama",
      kind: "video",
      title: "Llama Drama: one road, one llama, no plan",
      channelId: "open-cinema",
      src: "/media/video/llama-drama.mp4",
      poster: "/media/video/llama-drama.jpg",
      seconds: 58,
      views: 1_284_000,
      likes: 48_200,
      at: now - 3 * DAY,
      topics: ["Films", "Animation", "Funny"],
      description:
        "Koro wants the grass on the other side. The road between has never had this much traffic.\n\nMade in Patagonia’s colours by four people in a few weeks, with free software. The files are free to open, change and learn from.",
      credit: {
        text: `Caminandes: Llama Drama © Pablo Vazquez, Beorn Leonard and Francesco Siddi, ${CC_BY_3}. Shortened.`,
        url: "https://commons.wikimedia.org/wiki/File:Caminandes-_Llama_Drama_-_Short_Movie.ogv",
      },
      chapters: [
        { start: 0, title: "An empty road" },
        { start: 9, title: "The first try" },
        { start: 23, title: "Testing the road" },
        { start: 41, title: "One more car" },
        { start: 50, title: "Flat out" },
      ],
    },
    {
      id: "mountain-lion-den",
      kind: "video",
      title: "Four mountain lion kittens in a den, five weeks old",
      channelId: "field-camera",
      src: "/media/video/mountain-lion-den.mp4",
      poster: "/media/video/mountain-lion-den.jpg",
      seconds: 30,
      views: 348_900,
      likes: 21_700,
      at: now - 9 * HOUR,
      topics: ["Wildlife", "Animals"],
      description:
        "Biologists reached the den while the mother was hunting, counted four kittens and left within minutes. Blue eyes turn gold at around four months.",
      credit: {
        text: "Santa Monica Mountains National Recreation Area, public domain. Shortened and cropped.",
        url: "https://commons.wikimedia.org/wiki/File:P-62%27s_4_Kittens_at_the_Den_(42168328594).webm",
      },
    },
    {
      id: "sprite-fright",
      kind: "video",
      title: "Sprite Fright: the log bridge",
      channelId: "open-cinema",
      src: "/media/video/sprite-fright.mp4",
      poster: "/media/video/sprite-fright.jpg",
      seconds: 34,
      views: 902_500,
      likes: 39_400,
      at: now - 12 * DAY,
      topics: ["Films", "Animation"],
      description:
        "Five teenagers, one boom box and a forest that was quiet until now. The opening of a ten-minute film about littering, with mushrooms.",
      credit: {
        text: "Sprite Fright © Blender Studio, CC BY 4.0. Shortened.",
        url: "https://commons.wikimedia.org/wiki/File:Sprite_Fright_-_Open_Movie_by_Blender_Studio.webm",
      },
    },
    {
      id: "coast-from-orbit",
      kind: "video",
      title: "A coastline from orbit, no sound",
      channelId: "above",
      src: "/media/video/coast-from-orbit.mp4",
      poster: "/media/video/coast-from-orbit.jpg",
      seconds: 34,
      views: 2_410_000,
      likes: 96_100,
      at: now - 2 * DAY,
      topics: ["Space", "Calm"],
      description:
        "Clouds build over warm ground and stop at the sea. Filmed from the window of the International Space Station, which passes this coast in under a minute.",
      credit: {
        text: "NASA, public domain. Shortened and cropped.",
        url: "https://images.nasa.gov",
      },
    },
    {
      id: "pottery-wheel",
      kind: "video",
      title: "One bowl, thrown slowly",
      channelId: "slow-hands",
      src: "/media/video/pottery-wheel.mp4",
      poster: "/media/video/pottery-wheel.jpg",
      seconds: 34,
      views: 41_200,
      likes: 3_880,
      at: now - 5 * DAY,
      topics: ["Making", "Calm"],
      description:
        "A kick wheel, a window and a potter at the handicrafts museum in Turku, Finland. No talking.",
      credit: {
        text: `Savenvalaja © Kauko Helavuo, ${CC_BY_3}. Shortened.`,
        url: "https://commons.wikimedia.org/wiki/Category:Pottery_making",
      },
    },
    {
      id: "sintel",
      kind: "video",
      title: "Sintel: the trailer",
      channelId: "open-cinema",
      src: "/media/sintel-trailer.mp4",
      poster: "/media/video/sintel.jpg",
      seconds: 52,
      views: 6_730_000,
      likes: 212_000,
      at: now - 400 * DAY,
      topics: ["Films", "Animation"],
      description:
        "A girl crosses a frozen world to find the dragon she raised. Turn on the captions for English or Portuguese.",
      credit: {
        text: `Sintel © Blender Foundation, ${CC_BY_3}`,
        url: "https://durian.blender.org",
      },
      chapters: [
        { start: 0, title: "The mountains" },
        { start: 10, title: "The gatekeeper" },
        { start: 24, title: "The dragon" },
        { start: 35, title: "The quest" },
        { start: 46, title: "Credits" },
      ],
      tracks: [
        {
          src: "/media/sintel-trailer.en.vtt",
          srcLang: "en",
          label: "English",
        },
        {
          src: "/media/sintel-trailer.pt.vtt",
          srcLang: "pt-BR",
          label: "Português",
        },
      ],
    },
    {
      id: "kittens-crossing",
      kind: "video",
      title: "Three kittens keep up with their mother",
      channelId: "field-camera",
      src: "/media/video/kittens-crossing.mp4",
      poster: "/media/video/kittens-crossing.jpg",
      seconds: 17,
      views: 129_400,
      likes: 14_050,
      at: now - 1 * DAY,
      topics: ["Animals", "Funny"],
      description: "She stops when they stop. They stop often.",
      credit: {
        text: "Jeromi Mikhael, CC0. Shortened.",
        url: "https://commons.wikimedia.org/wiki/File:Three_orange_kittens_following_their_mother.webm",
      },
    },
    {
      id: "tears-of-steel",
      kind: "video",
      title: "Tears of Steel: the workshop scene, filmed in a church",
      channelId: "open-cinema",
      src: "/media/video/tears-of-steel.mp4",
      poster: "/media/video/tears-of-steel.jpg",
      seconds: 34,
      views: 588_000,
      likes: 17_900,
      at: now - 47 * DAY,
      topics: ["Films"],
      description:
        "Real actors, a real church in Amsterdam, and everything metal added afterwards. This cut has the workshop from both sides.",
      credit: {
        text: `Tears of Steel © Blender Foundation, ${CC_BY_3}. Shortened and cropped.`,
        url: "https://mango.blender.org",
      },
    },
    {
      id: "big-buck-bunny",
      kind: "video",
      title: "Big Buck Bunny: the trailer",
      channelId: "open-cinema",
      src: "/media/video/big-buck-bunny.mp4",
      poster: "/media/video/big-buck-bunny.jpg",
      seconds: 32,
      views: 9_120_000,
      likes: 301_000,
      at: now - 900 * DAY,
      topics: ["Films", "Animation", "Funny"],
      description:
        "A very large rabbit has a very good morning, until three rodents see him first.",
      credit: {
        text: `Big Buck Bunny © Blender Foundation, ${CC_BY_3}`,
        url: "https://peach.blender.org",
      },
    },
    {
      id: "short-llama",
      kind: "short",
      title: "He checked both ways. Once.",
      channelId: "open-cinema",
      src: "/media/video/short-llama.mp4",
      poster: "/media/video/short-llama.jpg",
      seconds: 9,
      views: 734_000,
      likes: 61_000,
      at: now - 2 * DAY,
      topics: ["Funny", "Animation"],
      description: "",
      credit: {
        text: `Caminandes © Pablo Vazquez, Beorn Leonard and Francesco Siddi, ${CC_BY_3}. Shortened and cropped.`,
        url: "https://commons.wikimedia.org/wiki/File:Caminandes-_Llama_Drama_-_Short_Movie.ogv",
      },
    },
    {
      id: "short-stream",
      kind: "short",
      title: "The end of a two-hour walk",
      channelId: "minute-outside",
      src: "/media/video/short-stream.mp4",
      poster: "/media/video/short-stream.jpg",
      seconds: 9,
      views: 18_200,
      likes: 2_140,
      at: now - 6 * DAY,
      topics: ["Calm"],
      description: "",
      credit: {
        text: "David Nind, CC0. Shortened.",
        url: "https://commons.wikimedia.org/wiki/File:Mt_Nimrod_Scenic_Reserve_-_Waterfall_on_Nimrod_Stream_(video).webm",
      },
    },
    {
      id: "short-kittens",
      kind: "short",
      title: "Roll call",
      channelId: "field-camera",
      src: "/media/video/short-kittens.mp4",
      poster: "/media/video/short-kittens.jpg",
      seconds: 9,
      views: 402_000,
      likes: 55_300,
      at: now - 1 * DAY,
      topics: ["Animals", "Funny"],
      description: "",
      credit: {
        text: "Jeromi Mikhael, CC0. Shortened and cropped.",
        url: "https://commons.wikimedia.org/wiki/File:Three_orange_kittens_following_their_mother.webm",
      },
    },
    {
      id: "short-falls",
      kind: "short",
      title: "Snowmelt, 3,900 metres up",
      channelId: "minute-outside",
      src: "/media/video/short-falls.mp4",
      poster: "/media/video/short-falls.jpg",
      seconds: 9,
      views: 7_900,
      likes: 830,
      at: now - 10 * DAY,
      topics: ["Calm"],
      description: "",
      credit: {
        text: "CorraleH, CC0. Shortened.",
        url: "https://commons.wikimedia.org/wiki/File:Waterfall_in_Huascar%C3%A1n_National_Park_-_Peru.webm",
      },
    },
  ]
}

const DANIEL = {
  name: "Daniel Okafor",
  image: portrait("1507003211169-0a1dd7228f2d"),
}
const EMMA = {
  name: "Emma Lindqvist",
  image: portrait("1438761681033-6461ffad8d80"),
}
const MAYA = {
  name: "Maya Chen",
  image: portrait("1534528741775-53994a69daeb"),
}
const NORA = {
  name: "Nora Ahmed",
  image: portrait("1544005313-94ddf0286df2"),
}
const PRIYA = { name: "Priya Raman" }

export function createSampleComments(now: number): VideoComment[] {
  const add = (
    videoId: string,
    person: VideoPerson,
    hours: number,
    likes: number,
    text: string
  ): VideoComment => ({
    id: `${videoId}-${person.name}`,
    videoId,
    person,
    at: now - hours * HOUR,
    likes,
    text,
  })
  return [
    add(
      "llama-drama",
      MAYA,
      40,
      2_310,
      "The hoof test at 0:26 is me before every email I send."
    ),
    add(
      "llama-drama",
      DANIEL,
      31,
      870,
      "0:51 he isn’t hurt. He’s reconsidering."
    ),
    add(
      "llama-drama",
      PRIYA,
      12,
      96,
      "Showed my students 0:09 and then 0:41 side by side: same camera, same road, and the second one is funny because the first one wasn’t."
    ),
    add(
      "llama-drama",
      NORA,
      5,
      14,
      "Is the scene file still up? I want to see how the fog at 0:03 is lit."
    ),
    add("mountain-lion-den", EMMA, 7, 1_940, "That look at 0:05. I apologise."),
    add(
      "mountain-lion-den",
      DANIEL,
      6,
      640,
      "0:19 all of eight centimetres tall and already furious."
    ),
    add(
      "mountain-lion-den",
      NORA,
      2,
      58,
      "How do they know the mother is away before going in?"
    ),
    add(
      "coast-from-orbit",
      PRIYA,
      30,
      3_020,
      "The clouds stop exactly at the water around 0:20. I have watched this ten times."
    ),
    add(
      "coast-from-orbit",
      MAYA,
      21,
      410,
      "Thank you for leaving the sound out."
    ),
    add(
      "pottery-wheel",
      NORA,
      52,
      330,
      "My shoulders dropped at 0:12 and stayed there."
    ),
    add(
      "sintel",
      EMMA,
      800,
      12_400,
      "0:24 and I’m eleven again. Still the one I show people first."
    ),
    add(
      "kittens-crossing",
      MAYA,
      18,
      720,
      "The one at 0:06 is not going to make it to school on time."
    ),
    add(
      "tears-of-steel",
      DANIEL,
      500,
      205,
      "At 0:21 only the jacket is real. The jacket."
    ),
    add(
      "big-buck-bunny",
      PRIYA,
      2_000,
      8_800,
      "0:26 is the best villain entrance in ten seconds of screen time."
    ),
  ]
}

export function createSampleLibrary(now: number): VideoLibrary {
  return {
    subscriptions: ["open-cinema", "field-camera", "above"],
    liked: ["big-buck-bunny", "coast-from-orbit"],
    later: ["pottery-wheel", "tears-of-steel"],
    likedComments: [],
    history: [
      { videoId: "sprite-fright", time: 21, at: now - 5 * HOUR },
      { videoId: "coast-from-orbit", time: 34, at: now - 28 * HOUR },
      { videoId: "big-buck-bunny", time: 11, at: now - 3 * DAY },
    ],
  }
}
