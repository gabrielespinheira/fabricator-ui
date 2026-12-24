import { palm, spread } from "./hands"
import { at, type Drawings, sparkle, star } from "./parts"
import {
  bust,
  gendered,
  hair,
  head,
  look,
  role,
  shirts,
  shoulders,
  sleeves,
  type Who,
} from "./people-kit"

const beard = (color = "n4") =>
  `${color} M4.1 13.5q1.2 1.7 2.2 1.7 2.2-.4 3.7-.4h4q1.5 0 3.7.4 1 0 2.2-1.7.7 8.8-7.9 8.9-8.6-.1-7.9-8.9z; r2 M9.2 17h5.6q-.3 2.2-2.8 2.2T9.2 17z`
const moustache = (color: string) =>
  `${color} M12 15.7q2.7-1.1 4.3 1 .6.8-.3.9-2.5.5-4-.8-1.5 1.3-4 .8-.9-.1-.3-.9 1.6-2.1 4.3-1z`
const glasses = (color = "s6") =>
  `%${color}/1.3 M8.3 10.6a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 1 0 0-5.4zM4.3 12.8l1.3.2; ${color}/1.3 M11 13h2`
const wrinkles = "%y3/1.1 M5.9 16.4q.9.5 1.5 1.5"

const thin = (color: string) =>
  `%${color} M4.1 14.5Q2.3 9.7 5 6.7q.9 2.7.3 5 .1 2-1.2 2.8z`

const heads: Drawings = {
  "👶": head({
    look: `${look.glad}; %o2 e6.9 15.7 1.2 .8`,
    over: "n4/1.5 M12.3 7q2-.5 1.7-2.3-.6-1.5-2.2-.8-1.3 1 .1 2",
  }),
  "🧒": head({
    hair: {
      back: hair.bob().back!.replace("18Q", "16.5Q"),
      front:
        "n4 M4.2 13.3Q3.5 3.3 12 3q8.5.3 7.8 10.3-1.6-.7-2.1-2.8H6.3q-.5 2.1-2.1 2.8z",
    },
    look: look.glad,
  }),
  "👦": head({
    hair: {
      front:
        "n4 M4.1 13.3Q2.7 2.5 12 2.2q9.3.3 7.9 11.1-1.9-.9-2-3.8-2 .8-3.5-.5-1.6 1.5-3.5.3-1.7 1.3-3.5.1-.9 2.7-1.5 2.9-.4.8-1.8 1z",
    },
    look: look.glad,
  }),
  "👧": head({
    hair: {
      back: "%n4 M5.5 8.5Q1 7 .9 12q-.2 4.6 1.4 7.6.8 1.3 1.7 0 2-3.5 2.2-8z",
      front:
        "n4 M4.2 13.3Q3.5 2.5 12 2.2q8.5.3 7.8 11.1Q14.3 12.5 12 6.5 9.7 12.5 4.2 13.3z",
    },
    look: look.glad,
    over: "%r2 c3.9 9.6 1.4",
  }),
  "🧑": head({ hair: hair.bob() }),
  "👱": head({ hair: hair.bob("y3") }),
  "👱‍♂️": head({ hair: hair.crop("y3") }),
  "👱‍♀️": head({
    hair: {
      back: "y3 M16.5 4.5q5.2-2.3 6.5 3 .9 6-1.6 10.5-1 1.4-1.9 0-1-3.5-1.5-8z",
      front:
        "y3 M4.1 13.4Q3 2.8 12 2.5q9 .3 7.9 10.9-3-1-4.4-5.4-4.3 4.7-11.4 5.4z",
    },
    over: "p3 c18.9 5.3 1.5",
  }),
  "👨": head({ hair: hair.crop() }),
  "🧔": head({ hair: hair.bob(), over: beard() }),
  "🧔‍♂️": head({ hair: hair.crop(), over: beard() }),
  "🧔‍♀️": head({ hair: hair.long(), over: beard() }),
  "👩": head({ hair: hair.long() }),
  "🧓": head({
    hair: hair.bob("s2"),
    look: `${look.calm}; ${wrinkles}`,
    over: glasses("s4"),
  }),
  "👴": head({
    hair: { front: thin("s2") },
    look: `%k/2 M8.9 13.6v-1; k/1.6 M10 19q2 1.2 4 0; ${wrinkles}`,
    over: moustache("s2") + "; %s2/1.4 M7.3 10.2q1.2-.9 2.7-.3",
  }),
  "👵": head({
    hair: {
      back: "s2 c12 3.7 3.1; s2 M3.3 15Q1.5 4 12 3.7 22.5 4 20.7 15z",
      front:
        "s2 M4.3 13.2Q3.8 4.2 12 4q8.2.2 7.7 9.2Q14.6 12.5 12 7.6 9.4 12.5 4.3 13.2z",
    },
    look: `${look.calm}; ${wrinkles}`,
    over: `s3/1 M9.7 3.5q2.3 1.3 4.6 0; ${glasses("s4")}`,
  }),
}
const tones = {
  "🦰": { p: hair.bob("o3"), m: hair.crop("o3"), w: hair.long("o3") },
  "🦱": {
    p: { ...hair.curly(), back: "%n4 c3.3 13.2 2.6; %n4 c4.2 17 2.2" },
    m: hair.curly(),
    w: hair.curls(),
  },
  "🦳": { p: hair.bob("s2"), m: hair.crop("s2"), w: hair.long("s2") },
  "🦲": { p: hair.bald(), m: hair.bald(), w: hair.bald() },
} as const
for (const [tone, styles] of Object.entries(tones))
  Object.assign(
    heads,
    role(tone, (who) =>
      head({
        hair: styles[who],
        over:
          tone === "🦲"
            ? who === "m"
              ? moustache("n4")
              : who === "w"
                ? "%y3 c4.2 17 1.1; %k/1.2 M6.9 10.5q1.3-1.1 2.9-.6"
                : ""
            : "",
      })
    )
  )

// Raised or folded arms, in the sleeve's colour with a skin-tone hand.
const wave = (color: string) =>
  `${color}/4.2 M19.5 21L20.8 13.5; ${at(20.9, 7.6, 0.36, palm("y2", "y4"), 8)}`

const gestures: Drawings = {
  ...gendered("🙍", (who) => bust(who, { look: look.sad })),
  ...gendered("🙎", (who) => bust(who, { look: look.cross })),
  ...gendered("🙅", (who) =>
    bust(who, {
      look: look.cross,
      props: `${sleeves[who]}/4.2 M17.8 22L7.5 15.8; ${shirts[who]}/4.2 M6.2 22l10.3-6.2; y2/3.5 M5.5 14.5L2.7 11.2M18.5 14.5l2.8-3.3`,
    })
  ),
  ...gendered("🙆", (who) => {
    const c = shirts[who]
    return `[t0 2.6 s.9; ${bust(who, { look: look.glad })}; ]; %${c}/3.3 M4.3 21.5Q-1.5 10.5 5.6 5; %y2/3 M7 3.9L10.6 2.3`
  }),
  ...gendered("💁", (who) =>
    bust(who, {
      look: look.glad,
      props: `${sleeves[who]}/3.8 M17.5 21.7L19 17.8; y2/2.4 M19.2 15.8l3.3-1.6M19.2 15.8l1.3-2.7; y2 c18.9 16.2 1.7`,
    })
  ),
  ...gendered("🙋", (who) =>
    bust(who, { look: look.glad, props: wave(sleeves[who]) })
  ),
  ...gendered("🧏", (who) =>
    bust(who, {
      props: `${sleeves[who]}/3.8 M19.8 21.5v-3.5; y2/2.1 M19 15.5L17.7 10.3; y2 M17.8 13.8h3.6q.8 2 0 4.2h-3.3q-1.1-2-.3-4.2z; s3/1.3 M20.7 6.8q1.7 1.5 1.7 3.5M20.9 3.5q2.7 2 2.4 5`,
    })
  ),
  ...gendered("🙇", (who) => {
    const c = shirts[who]
    const h = {
      p: "Q3.5 7.5 12 7.2q8.5.3 8 9.3",
      m: "Q4.5 8 12 7.7q7.5.3 7 8.8",
      w: "Q2.5 7.3 12 7q9.5.3 9 11.5",
    }[who]
    return `${c} M1 22.8q0-8 6-9h10q6 1 6 9z; y2 q12 16 6.5 6; n4 M${who === "w" ? "3 18.5" : who === "m" ? "5 16.5" : "4 16.5"}${h}q-3 .7-4-2H8q-1 2.7-4 2z; %k/1.5 M8 19q1.3 1.2 2.6 0; y2/3 M7.5 22h9; %s3/1.5 M7.5 3.9L6.3 1.6M12 3.3V1.3`
  }),
  ...gendered("🤦", (who) =>
    bust(who, {
      look: "k/1.5 M9.7 18.6q2.3-1.4 4.6 0",
      props: `${sleeves[who]}/4 M18.5 21.5L16.5 16.5; y3 M17.8 16.2q-2.8 1.2-4-1.2L8 11.2q-1.3-1 -.6-1.9.7-.8 1.9-.2l3 1.5-3.7-3.4q-.9-1 .1-1.7.9-.6 1.8.3l3.5 3.2-2.3-3.7q-.6-1.2.5-1.6 1-.3 1.6.7l4.7 7q1.4 2.7-.7 6z`,
    })
  ),
  ...gendered("🤷", (who) =>
    bust(who, {
      props: `%${sleeves[who]}/3.6 M5 21.5L3.4 18.2; ${at(3.3, 14.6, 0.3, `[m; ${spread()}; ]`, -28)}; ${at(20.7, 14.6, 0.3, spread(), 28)}`,
      look: "%k/2 M8.9 13.6v-1; %k/1.3 M7.1 10q1.3-1 2.8-.3; k/1.6 M9.3 17.9h5.4",
    })
  ),
}

const lapels = (color: string, shirt = "s0", tie = "") =>
  `${shirt} M8.5 15.4h7l-3.5 7.9z; %${color} M8.7 15.3l3.3 8h-3.7L6.5 17z; ${tie ? `${tie} M11.2 17h1.6l.9 4.5-1.7 2-1.7-2z` : ""}`
const coat = `${shoulders("s1")}; b2 M8.8 15.4h6.4l-3.2 8z; %s2/1 M8.7 15.6l3 7.6`

const cap = (color: string, peak: string, badge: string) =>
  `${color} M2.9 7.4Q2.2 4 6 2.5q6-2.2 12 0Q21.8 4 21.1 7.4q-1 1.7-2.6 2.3h-13Q3.9 9.1 2.9 7.4z; ${peak} M4.7 9q7.3-1.9 14.6 0 .8 1.5.2 3.2-7.5-2.5-15 0-.6-1.7.2-3.2z; ${badge} c12 5.7 1.8`
const helmet = (color: string, ridge: string) =>
  `${color} M3 9.7Q3.3 1 12 .9q8.7.1 9 8.8z; ${ridge} r9.9 .1 4.2 9.5 1.6; ${color} r1.3 8.5 21.4 3 1.5`
const crown = (color = "y3") =>
  `${color}+1 M4 7.5L3.3.5l4.5 3.2L12-.7l4.2 4.4L20.7.5 20 7.5z; r2 c12 5 1.2; %b2 c7.4 5.6 .9`

const jobs: Drawings = {
  ...role("⚕", (who) =>
    bust(who, {
      shirt: "s1",
      outfit: coat,
      props:
        "s5/1.2 M7.5 15.9q-.5 4 1.5 5.3M16.5 15.9q.3 2.6-.2 3.6; s5 c9.5 21.3 1.2; s5/1.2 M16.2 19.5q-1.7.3-1.6 2.5M16.2 19.5q1.8.2 1.7 2.5",
    })
  ),
  ...role("🎓", (who) =>
    bust(who, {
      tall: true,
      shirt: "s5",
      outfit: "%s6/1.2 M9 15.7l2.5 7.5; y3 M10.8 16.5h2.4l-1.2 4z",
      over: "s5 M5 5.5h14v4.7q-7-2-14 0z; s6+.8 M12-.7L23.3 4 12 8.5.7 4z; y3/1.3 M12 4l8 1.5v5.5; y3 c20 12 1.5",
    })
  ),
  ...role("🏫", (who) =>
    bust(who, {
      scene:
        "n2 r.5 1.5 23 16.5 1.8; g4 r2 3 20 13.5 .8; s0/1.1 M3.8 5.5h2.5M3.8 8h1.7M18 5.5h2.3",
      over: glasses("s6"),
      props: "r2 r7.5 18 9 5.8 .9; r3 M7.5 21.7h9v2.1h-9z",
    })
  ),
  ...role("⚖", (who) =>
    bust(who, {
      shirt: "s6",
      outfit: "%s0 M12 16.5l-3.3-1.2-.2 2 2.9 4.7h.6z",
      props: "n2/1.7 M22.3 22.3l-4-4; n3 r14.7 14.8 6.2 3.8 1 -45",
    })
  ),
  ...role("🌾", (who) =>
    bust(who, {
      shirt: "r2",
      outfit: "%b3 r7 15 2.2 8.4; b3 r7 19 10 4.5",
      over: "y3 M5.8 7Q6.3.4 12 .2q5.7.2 6.2 6.8z; y3 e12 7.7 12 2.9; n3/1.7b M5.9 6.3q6.1 1.5 12.2 0",
      props:
        "o2 M22.5 15.2q-1.5 5.7-3.5 7.7-1.2.7-1.2-.7.2-3.8 2-7.7z; g3/1.8 M21.3 14.5l-1.3-2.7M21.3 14.5l1.3-2.2",
    })
  ),
  ...role("🍳", (who) =>
    bust(who, {
      shirt: "s1",
      outfit:
        "s2/1 M12 16.5v7; s3 c10 19 .6; s3 c14 19 .6; r2 M9 15.3h6l-3 2.7z",
      over: "s1 M6 9.3L5.6 6q-3-1-2-4 1-2.3 3.7-2 1.7-2 4.7-2t4.7 2q2.7-.3 3.7 2 1 3-2 4L18 9.3z; s2 M5.9 7.2h12.2v2.6H5.9z",
    })
  ),
  ...role("🔧", (who) =>
    bust(who, {
      shirt: "b3",
      outfit: "b4 M8.8 15.4h6.4l-3.2 3.3z; b4/1 M12 18.5v5",
      props:
        "s3/2.5 M18.3 22.3l2.3-4.7; s3 M18.7 15.7l.6-2.7 1.5 2 1.9-.7.1-2.3q2 2 .4 4.7-1.7 2-3.6 1-1.3-.8-.9-2z",
    })
  ),
  ...role("🏭", (who) =>
    bust(who, {
      shirt: "s4",
      over: "s5 M3.3 9.5Q3.3 1 12 .9q8.7.1 8.7 8.6v3.2q-8.7-2.2-17.4 0z; b2 r6.3 5 11.4 4.3 1",
      props: `s4/2 M23 22l-3.8-2.2; ${star(17.7, 18.5, 3, "y2", 0.4, 0.5, 6)}; o3 c17.7 18.5 1`,
    })
  ),
  ...role("💼", (who) =>
    bust(who, {
      shirt: "s5",
      outfit: lapels("s6", "s0", who === "m" ? "b3" : who === "p" ? "g3" : ""),
    })
  ),
  ...role("🔬", (who) =>
    bust(who, {
      shirt: "s1",
      outfit: coat,
      over: "s4/1.3 M4.2 12.7h1.5M18.3 12.7h1.5; b1 r5.4 10.3 13.2 5.2 2.3; %k/2 M8.9 13.4v-1",
      props:
        "s2 M17.7 13.5h4.6v1.3h-.7v2.5l1.9 4.3q.5 1.8-1.3 1.8h-4.4q-1.8 0-1.3-1.8l1.9-4.3v-2.5h-.7z; g2 M17.9 18.7h4.2l1.2 2.9q.3 1.3-.9 1.3h-4.8q-1.2 0-.9-1.3z",
    })
  ),
  ...role("💻", (who) =>
    bust(who, {
      props:
        "s2 M3.8 16.8q0-1.3 1.3-1.3h13.8q1.3 0 1.3 1.3v7H3.8z; s0 c12 19.5 1.3; s3 r1.5 22.5 21 1.5 .7",
    })
  ),
  ...role("🎤", (who) =>
    bust(who, {
      shirt: who === "m" ? "r3" : "s5",
      hair: { p: hair.bob("g3"), m: hair.crop("b3"), w: hair.long("p2") }[who],
      look:
        look.glad +
        (who === "m"
          ? "; r2 M6.5 7l5 3-2.5 2 2.2 3.8-5.5-4 2-1.5z"
          : `; ${star(8.7, 13, 2.8, "v2", 0.5)}; k/2 M8.9 13.4v-1`),
      props: "s6/2.2 M21.5 22.5l-3.3-5.2; s4 c17.6 16.3 2.5",
    })
  ),
  ...role("🎨", (who) =>
    bust(who, {
      shirt: "t3",
      outfit: "s0 M8.8 15.4h6.4l-3.2 3.5z",
      over: "r3 M3.3 8Q1.7 3 7.5 1.5 14-.6 19 2.2q3.5 2 2 5.3-8.7-2.7-17.7.5z; r4/1.6 M11.5.8L11-.7",
      props:
        "n2 M14 20.7q.2-3.7 4.2-3.7 4.8.3 4.8 3.5-.5 3.3-4.5 3.3-1.7-.3-1-1.3.3-.8-.8-.7-2.3.5-2.7-1.1z; r2 c17 19 .9; b3 c19.5 18.9 .9; g3 c21.3 20.7 .9",
    })
  ),
  ...role("✈", (who) =>
    bust(who, {
      shirt: "b5",
      outfit: `${lapels("b4", "s0", "s6")}; %y2/1.2 M3.7 18.8l2.8 1`,
      over: cap("b5", "s6", "y2"),
    })
  ),
  ...role("🚀", (who) =>
    bust(who, {
      shirt: "s1",
      outfit: "s3 r8.2 18.2 7.6 4 1; r2 c10.2 20.2 .8; b3 r12 19.5 2.5 1.4 .4",
      behind: "s1 q12 12.2 12.5 12.5; s4 q12 12.9 9.8 10.3",
      ears: false,
    })
  ),
  ...role("🚒", (who) =>
    bust(who, {
      shirt: "n4",
      outfit: "%y2/1.5b M3 20h6M12 15.5",
      over: `${helmet("r2", "r3")}; y2 M12 2.5l2.3 1.2v2.2q-.3 1.7-2.3 2.5-2-.8-2.3-2.5V3.7z`,
      props: "n2/1.8 M17.5 23l3-7; s3 M19 12.8l4.5 1.7q0 3-2 4l-3.7-1.5z",
    })
  ),
  ...gendered("👮", (who) =>
    bust(who, {
      shirt: "b4",
      outfit: `${lapels("b5", "b3", "s6")}; ${star(18, 19.7, 1.9, "y2", 0.4)}`,
      over: cap("b4", "s6", "y2"),
    })
  ),
  ...gendered("🕵", (who) =>
    bust(who, {
      shirt: "n2",
      outfit: lapels("n3", "s0", "r3"),
      over: "s5 M5.5 7Q5.7.5 9 .4q1.5 0 3 1 1.5-1 3-1 3.3.1 3.5 6.6z; s6/1.8b M5.4 6.3q6.6 1.3 13.2 0; s5 e12 8 11.5 2.3",
      props: "s4/2 M22.3 22.5l-2-2.7; s4 c18.6 17.7 3.5; b1 c18.6 17.7 2.2",
    })
  ),
  ...gendered("💂", (who) =>
    bust(who, {
      tall: true,
      shirt: "r3",
      outfit:
        "%y2 M3.6 17.5q1.6-1.7 4-2l.5 2.2-4.7 2z; y2/1.1 M12 16.5v7; y2 c10 19 .5; y2 c14 19 .5",
      over: "s6 M3.7 13.2Q1.5-1.5 12-1.7 22.5-1.5 20.3 13.2q-1-2.5-2.5-3.5H6.2q-1.5 1-2.5 3.5z; y3/1.1 M6.5 17q0 5 5.5 5t5.5-5",
    })
  ),
  "🥷": bust("p", {
    shirt: "s6",
    hair: {},
    ears: false,
    look: "s5 q12 12.2 9.2 9.8; y2 r5 10.3 14 5.4 2.5; %k/2 M8.9 13.7v-1.2; %k/1.4 M7 10.8l2.9 1.1; s6 M2.9 8.2q9-3 18.2 0l-.2 1.6q-9-2.5-17.8 0z",
    props:
      "%s5/1.2 M9 16.5l5.5 6.5; s4/1.7 M20 14.5L22.7 8.5; s6/2 M19.3 16l1-2",
  }),
  ...gendered("👷", (who) =>
    bust(who, {
      shirt: "o3",
      outfit: "%y2/1.7b M8 15.7v8M3 20.3h5; b3 M9 15.4h6l-3 3.5z",
      over: helmet("y3", "y4"),
    })
  ),
  "🫅": bust("p", {
    tall: true,
    shirt: "r3",
    outfit:
      "s1 M7.5 15.3h9l1.5 3.5q-6 2.5-12 0z; s5 c9 17.8 .5; s5 c12 18.5 .5; s5 c15 17.8 .5",
    over: crown(),
  }),
  "🤴": bust("m", {
    tall: true,
    shirt: "b3",
    outfit: "%y3 M3.3 17.8q1.8-2 4.7-2.3l-.5 3z; y3/1.2 M12 16.5v7",
    over: crown(),
  }),
  "👸": bust("w", {
    tall: true,
    shirt: "p2",
    outfit: "y2 c12 18.5 1.2; p1/1.3 M8 16.2q4 3.8 8 0",
    over: crown(),
  }),
  ...gendered("👳", (who) =>
    bust(who, {
      hair: {},
      look: who === "w" ? look.calm : `${look.calm}`,
      over: `${who === "m" ? beard("n4") : ""}; s1 M3 10.5Q1.3.5 12 .2 22.7.5 21 10.5q-3.7-3.2-9-3.3-5.3.1-9 3.3z; s2/1.4 M5 7q6-6.2 13-5.2M4.5 4.3Q12 2 19.8 7`,
    })
  ),
  "👲": bust("m", {
    shirt: "r3",
    outfit: "y2/1.2 M12 16.5v7; y2/1.2 M12 18h2.5M12 21h2.5",
    over: "s6 M3.5 9.5Q3.5 1.2 12 1q8.5.2 8.5 8.5-8.5-2.2-17 0z; r3 M3.3 9.7q8.7-2.7 17.4 0v2q-8.7-2.5-17.4 0z; r3 c12 .9 1.3",
  }),
  "🧕": bust("w", {
    shirt: "v3",
    hair: {},
    ears: false,
    outfit: "",
    behind: "",
    look: `v3 M12 1.3q10.3.2 10 11.2 1.3 10.5-4.5 13h-11Q.7 23 2 12.5 1.7 1.5 12 1.3z; y2 q12 13 6.9 7.6; ${look.calm}; v4/1.3 M5.5 18.5q3 4.7 10.5 5.5`,
  }),
  ...gendered("🤵", (who) =>
    bust(who, {
      shirt: "s6",
      outfit: `${lapels("s5", "s0")}; %r2+.5 M11.6 18l-2.1-1.2v2.4z; r3 c12 18 .8`,
    })
  ),
  ...gendered("👰", (who) =>
    bust(who, {
      shirt: who === "m" ? "s2" : "s1",
      behind: "s1 M.5 25Q-1.5-.8 12-1 25.5-.8 23.5 25z",
      outfit: who === "m" ? lapels("s3", "s0", "s4") : "s2/1.2 M8 16.5q4 4 8 0",
      over: "%p2 c8.5 3.5 1.7; p3 c12 2.7 2; y2 c12 2.7 .7",
    })
  ),
}

const nursing = (who: Who, bottle: boolean) =>
  bust(who, {
    look: look.closed,
    props: `b1 M9 23.4q-.7-5 4-6l6-1q3.5.5 3.5 4 0 3-3.5 3z; y2 c17.5 17.5 3.1; k/1 M16.3 18.3q.7.5 1.4 0; ${bottle ? "s1 r10.2 13.3 5 3 1 25; o2 r14.6 15.1 1.9 1.7 .6 25; b2 r10.5 13.6 1 2.7 .4 25" : ""}; y2/2.8 M9.5 22.5h7`,
  })
const pregnant = (who: Who) => {
  const c = shirts[who]
  const dark = sleeves[who]
  return `${c} M7.5 23.4V15q.2-4 4-4.3 4.5.2 4.7 4.5 3.8 1.5 3.6 4.8-.4 3.2-3.6 3.4z; ${dark}/2.6 M10.2 14.3l.5 4.5; y2/2.5 M10.9 19.6l4.5.4; ${at(11.8, 6.3, 0.48, head({ hair: { p: hair.bob(), m: hair.crop(), w: hair.long() }[who] }))}`
}

const parents: Drawings = {
  "🤰": pregnant("w"),
  "🫃": pregnant("m"),
  "🫄": pregnant("p"),
  "🤱": nursing("w", false),
  ...role("🍼", (who) => nursing(who, true)),
}

const wings =
  "%s1 M8 16.5Q5.5 12 1.7 11.5q-2 .5-1 2.7.6 1 1.5 1.3-1 1-.3 2 .7.8 1.6.8-.4 1 .5 1.7 2 1 4.5-.5z"
const santa = (color = "r3") =>
  `${color} M4 8.5Q5 .5 12.5.3q8 .2 9.7 9.7-1.5 1.5-3-.5-.5-1.5-1.7-2z; s1 r2.6 7.3 18.8 4 2; s1 c21 11.5 2.4`
const whiteBeard =
  "s1 M4 13.5q1.4 2 3.5 1.7 2.3-1 4.5-1t4.5 1q2.1.3 3.5-1.7 1 11.5-8 12-9-.5-8-12z; r3 M10 18h4q-.3 1.5-2 1.5T10 18z"
const hero = (who: Who, villain: boolean) => {
  const suit = (
    villain ? { p: "v4", m: "b4", w: "p4" } : { p: "g3", m: "b3", w: "r2" }
  )[who]
  const cape = villain ? "s6" : { p: "o3", m: "r3", w: "b3" }[who]
  const mask = villain ? "v3" : cape
  return bust(who, {
    tall: villain,
    hair: villain
      ? {
          back: who === "w" ? hair.long("o2").back : "",
          front:
            "o2 M4 13.5Q2 9 4.2 5.5L3 1.5l4.2 1.7L9-.5l3.5 3L16-.5l1 3.7 4-1.7-1.2 4Q22 9 20 13.5q-2-2-2-5l-6-1.5L6 8.5q0 3-2 5z",
        }
      : undefined,
    shirt: suit,
    outfit: `%${cape} M2 23.4q-.3-7 5-7.8l2 1.5-3.5 6.3z; ${villain ? "" : star(12, 20.2, 2.6, "y2", 0.5)}`,
    look: `${mask} M4.2 11.3q7.8-1.3 15.6 0 .3 4.7-3.8 4.9-2.3-.3-4-2-1.7 1.7-4 2-4.1-.2-3.8-4.9z; %s0/1.9 M8.6 13.6v-.5; ${villain ? `k/1.6 M9.3 18.7q3.3.6 5-1.3${who === "m" ? "; o2 M10.5 20.2h3L12 23z" : ""}` : "k/1.6 M9.3 18.2q2.7 1.7 5.4 0"}`,
  })
}
const wizard = (who: Who) =>
  bust(who, {
    tall: true,
    shirt: "v3",
    hair: { p: hair.bob("n3"), m: hair.crop("s2"), w: hair.long("n3") }[who],
    look: look.calm + (who === "m" ? `; ${whiteBeard}` : ""),
    over: `v4 M4.5 8.5L9.7-1.7q1.5-2 3.5-.8l4.3 2.7q1.2 1-.5 1.3l-1.5.3 4 6.7z; v4 e12 8.7 11.5 2.5; y2/1.6b M5.8 6.7q6.2 1.5 12.4 0`,
    props: `n3/1.7 M21.5 23V12.5; ${star(21, 10.3, 2.7, "y2", 0.5)}`,
  })
const fairy = (who: Who) => {
  const c = { p: "y3", m: "g3", w: "p2" }[who]
  return `%t2 M11 13Q5.5 2.5 1.5 4-.5 6 1.5 10.5q1.7 3 4.5 3.2-3 1-3.3 3.8 0 3 3 2.5Q10 18.5 11 13z; ${c} M9.5 12h5l2.3 7.5H7.2z; %y2/1.9 M10.3 19.5l-.5 3; %y2/1.8 M9.3 13.5L6 16.5; ${at(12, 7.3, 0.45, head({ hair: { p: hair.bob("n3"), m: hair.crop("n3"), w: hair.long("o3") }[who] }))}; ${sparkle(21, 18, 2.4, "y2")}`
}
const vampire = (who: Who) =>
  bust(who, {
    shirt: "s6",
    hair: {
      p: hair.bob("s6"),
      m: {
        front:
          "s6 M4 13.2Q2.5 2.5 12 2.2q9.5.3 8 11-1.8-1-2.5-4.7L12 10.5 6.5 8.5Q5.8 12.2 4 13.2z",
      },
      w: hair.long("s6"),
    }[who],
    outfit:
      "%r3 M2.8 17.5L.8 11.7q3.7.7 7.7 4l3 7.7H8z; s0 M10 16h4l-2 6z; r3 c12 17.7 1",
    look: "%k/2 M8.9 13.6v-1; k/1.5 M8.9 17h6.2; %s0+.4 M9.7 17.5h1.2l-.6 1.7z",
  })
const merfolk = (who: Who) =>
  `t3 M8 13.5q-1.5 6 3.5 7.7 4.2 1 6-2.2l-2.3-.2q-1.2-.5-.4-1.5 1.5-1.6 3.7-1.3.4-2 2.6-2.6 1.4-.2 1.4 1.2 0 2.7-2 3.5.3 2-.7 3.2Q16.5 24.5 11 23.3 4 21.5 4.3 13z; y2 M4 9.5q4-1.5 7.5 0l-.3 5.3q-3.5 1-7 0z; ${who === "w" ? "p3 M4 11.3h7.3v2H4z" : ""}; y2/2 M4.3 10.7L1.7 14M11 10.7l3.5-1.5; y3/1.5 M15 14.5V2.5M12.8 2v2.7q.2 1.5 2.2 1.5t2.2-1.5V2; ${at(7.7, 5.5, 0.42, head({ hair: { p: hair.bob("r3"), m: hair.crop("r3"), w: hair.long("r3") }[who] }))}`
const elf = (who: Who) =>
  bust(who, {
    shirt: "g4",
    hair: { p: hair.bob("y3"), m: hair.long("n3"), w: hair.long("y3") }[who],
    outfit: "g3 M8.5 15.4h7l-3.5 5z; y2 c12 20.5 1",
    ears: false,
    behind: "",
    look: `%y2 M6 15.5L.3 8.8q-.2-.9.8-.7l5.4 3z; ${look.calm}`,
    over: "s2/1.2 M4.8 9.7Q12 7 19.2 9.7; t2 c12 8.4 1.2",
  })
const genie = (who: Who) => {
  const [skin, shade, vest] = {
    p: ["v2", "v3", "y3"],
    m: ["b2", "b3", "o3"],
    w: ["p2", "p3", "t3"],
  }[who] as [string, string, string]
  return `${skin} M6 12.5h11q1 6-4 7.5-3.5 1-3 2.7H5.5Q4.5 19 8.5 17.5 5.5 16 6 12.5z; ${vest} M6 12.3h11l-1 3.5q-4.5 1.5-9 0z; ${shade}/2.6 M7 13.5l-2.5 2 4 1.5M16 13.5l2.5 2-4 1.5; y3 M13 21.5q5 1.3 8.5-2 1.5-.3 1 1-1.5 3-6 3h-5z; ${at(11.5, 6.7, 0.5, head({ skin, shade, hair: who === "w" ? { back: "s6 M15 4q6-3 6.5 3 .3 6-3 8.5z", front: "s6 M4.2 12.5Q4 3 12 2.7q8 .3 7.8 9.8-6-1-7.8-5-1.8 4-7.8 5z" } : { front: "s6 c12 2 2.7; s6 M7 6q5-3 10 0-2 1.5-5 1.5T7 6z" }, over: who === "m" ? "s6 M10 19.5h4l-2 4.5z" : "" }))}`
}
const zombie = (who: Who) =>
  bust(who, {
    skin: "g2",
    shade: "g3",
    shirt: { p: "s4", m: "b4", w: "v4" }[who],
    hair: { p: hair.bob("s5"), m: hair.crop("s5"), w: hair.long("s5") }[who],
    look: "s0 c8.7 13 2.2; s0 c15.3 13 1.7; k c8.7 13 .9; k c15.3 13 .8; k M8.5 17.3h7v2.3h-7z; s0 r10 17.3 1.5 1.2; s0 r13 18.4 1.5 1.2",
    props: `${at(3.6, 18, 0.3, `[m; ${palm("g2", "g3")}; ]`, -6)}; ${at(20.4, 18, 0.3, palm("g2", "g3"), 6)}`,
  })

const fantasy: Drawings = {
  "👼": `[t0 1; ${bust("p", { shirt: "s1", scene: wings, hair: hair.curly("y3"), look: look.glad })}; ]; y3/1.4 M12 .9c2.5 0 4.2.4 4.2 1s-1.7 1-4.2 1-4.2-.4-4.2-1 1.7-1 4.2-1z`,
  "🎅": bust("m", {
    shirt: "r3",
    hair: {},
    outfit: "s1/2.2b M12 17v7",
    look: `%k/2 M8.9 13.3v-1; %o2 e6.7 15 1.2 .8; ${whiteBeard}`,
    over: santa(),
  }),
  "🤶": bust("w", {
    shirt: "r3",
    hair: hair.bob("s1"),
    outfit: "s1/2.2b M12 17v7",
    over: `${glasses("s4")}; ${santa()}`,
  }),
  "🧑‍🎄": bust("p", {
    shirt: "r3",
    hair: hair.bob("n3"),
    outfit: "s1/2.2b M12 17v7",
    look: look.glad,
    over: santa(),
  }),
  ...gendered("🦸", (who) => hero(who, false)),
  ...gendered("🦹", (who) => hero(who, true)),
  ...gendered("🧙", wizard),
  ...gendered("🧚", fairy),
  ...gendered("🧛", vampire),
  ...gendered("🧜", merfolk),
  ...gendered("🧝", elf),
  ...gendered("🧞", genie),
  ...gendered("🧟", zombie),
  "🧌": "n4/2 M3.5 23V7; n4 c3.5 5.5 2.6; s4 M5 23.4q-1.5-9 3-11h9q5.5 2 4 11z; n3 M6.5 18.5h13v4.9h-13z; g3/3.2 M6 15.5L4 18; g2 M12.8 1.5q6.7.2 6.7 7.2 0 6-6.7 6.2-6.7-.2-6.7-6.2 0-7 6.7-7.2z; g2 M6.5 7L2.9 4.5l1 5 3 .8zM19 7l3.7-2.5-1 5-3 .8z; k/1.8 M10 8.3v-.5M15.5 8.3v-.5; g3 e12.8 9.7 2.2 1.6; k/1.4 M9.7 12.6h6.2; s0+.4 M10.3 12.4l.5-1.7.7 1.7zM14.2 12.4l.5-1.7.7 1.7z; s5 M8 3Q12.8-1 17.5 3q-5-1-9.5 0z",
  "🫈": "n4 M9 5.5Q9.5 1 13 1.2q3.5.3 3.8 4.3 4 2 4 7.5 0 3-1.3 5l-1.7-1q.7-2 .3-4.5l-.3 3.5 2 7.2h-4.3l-2.7-5.5-2.3 5.5H6l2.5-7.7-.5-3-2.5 3.7Q3.7 15 3.5 13.8 6 7.5 9 5.5z; n2 M10.5 5q.3-2.2 2.3-2.2t2.2 2.2q0 2.5-2.2 2.6T10.5 5z; k/1.1 M11.9 4.6h.1M13.7 4.6h.1; n5/1 M10 11q2 1 4.5 0M10.5 14q2 .7 4 0",
}

const people: Drawings = {
  ...heads,
  ...gestures,
  ...jobs,
  ...parents,
  ...fantasy,
}
export default people
