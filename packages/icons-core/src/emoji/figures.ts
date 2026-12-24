import { spread } from "./hands"
import { at, heart, round, type Drawings } from "./parts"
import {
  bust,
  facingRight,
  gendered,
  hair,
  head,
  look,
  mini,
  role,
  shirts,
  sleeves,
  type Who,
} from "./people-kit"

const PANTS = "s5"
const PANTS_FAR = "s6"

/** Head to toe from the front. Its feet stand on 22.6. */
export function standing(who: Who, x = 12, shirt = shirts[who]) {
  const left = (value: number) => round(x - value)
  const legs =
    who === "w"
      ? `y2/2.2 M${left(1.4)} 17v4.4M${left(-1.4)} 17v4.4; ${shirt} M${left(1.9)} 9.5h3.8q1 .1 1.3 1.2l1.5 6.7q.1 1-.9 1.1h-7.6q-1-.1-.9-1.1l1.5-6.7q.3-1.1 1.3-1.2z`
      : `${PANTS}/2.6 M${left(1.5)} 16v5.4M${left(-1.5)} 16v5.4; ${shirt} r${left(3.1)} 9.3 6.2 7.7 1.9`
  return `${legs}; ${mini(x, 5.3, who, { look: look.calm })}`
}
const arms = (who: Who, x = 12) =>
  `${sleeves[who]}/1.9 M${round(x - 3.5)} 11.1L${round(x - 4)} 13.5M${round(x + 3.5)} 11.1L${round(x + 4)} 13.5; y2/1.9 M${round(x - 4.1)} 14.5l-.1 1.7M${round(x + 4.1)} 14.5l.1 1.7`

const walking = (who: Who) =>
  `${sleeves[who]}/2 M13.3 10.7l2.7 2.5; y2/1.9 M16.5 13.7l1.5 1.3; ${PANTS_FAR}/2.7 M13 16l2.3 2.8 2.4 1.7; ${PANTS}/2.7 M12.2 16l-1.9 3-1.9 2.7; ${shirts[who]}/5 M12.3 11.5l.3 3.5; ${sleeves[who]}/2 M11 11l-2 2.7; y2/1.9 M8.5 14.3L6.7 15.5; ${mini(11.5, 5.2, who)}`

const running = (who: Who) =>
  `${sleeves[who]}/2 M14 9.8l3 1.7; y2/1.9 M17.5 11.7l2-1.7; ${PANTS_FAR}/2.7 M14.5 15.3l2.7 2.2 4.2-.7; ${PANTS}/2.7 M13.3 15.5l-3.3 2.2.3 4; r2/2.2 M10.3 22l-1.7.2M21.7 16.5l.3-1; ${shirts[who]}/5 M12.5 11l1.2 3; ${sleeves[who]}/2 M11 11l-2.5 1.7; y2/1.9 M7.7 12.7L5.5 10.7; ${mini(10.3, 5, who)}`

const kneeling = (who: Who) =>
  `${PANTS}/3 M14 17.5l-4.5 3.8h9.3; ${PANTS_FAR}/2 M18.5 21.7h1.7; ${shirts[who]}/5.2 M13 12l.7 4; ${sleeves[who]}/2 M12.3 12.2l-1 3.3; y2/1.9 M11 16.3l-1.3 1.7; ${mini(12.2, 6.3, who, { scale: 0.42 })}`

const cane = (who: Who) =>
  `${walking(who)}; s0/1.5 M6.3 15.5L1.7 22.3; r3/1.5 M3 20.4l-1.3 1.9; s3/1.5 M6.3 15.5l-2 3`

const wheelchair = (who: Who, motor: boolean) => {
  const chair = motor
    ? "s5 r9 16.3 9.5 2.7 1; s6 M17.3 10h2.5v7.5h-2.5z; s5 M9.5 19h9.5v1.5H9.5z; s6 c10.5 21 2; s6 c18 20.3 2.7; s2 c18 20.3 1.1; s6/1.5 M8 14.5h2.5M8 14.5v-1.5"
    : "s4/1.5 M19.5 9.5h-1.7l-.5 7H10.5l-1.3 3.7; s4/1.6 M15.5 12.7a5 5 0 1 0 0 10 5 5 0 1 0 0-10z; s4/1.5 M8.8 20.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 1 0 0-2.6z; s4 c15.5 17.7 1.2"
  const body = `${PANTS}/2.8 M14.5 15.7H9l-1.7 4.5; s6/2 M7.2 20.7H5.5; ${shirts[who]}/4.8 M14.5 11l.3 3.5; ${sleeves[who]}/2 M13.7 11.3l-1 2.7; y2/1.9 M12.3 14.3H10; ${mini(13.3, 5.2, who)}`
  return motor ? `${chair}; ${body}` : `${body}; ${chair}`
}

const wheel = (x: number, y: number, r: number, color = "s5") =>
  `${color}/1.4 M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`
const cyclist = (who: Who) =>
  `${wheel(5.5, 18, 4)}; ${wheel(18.5, 18, 4)}; o3/1.5 M5.5 18l2-6.7M8 13h8l-4 5.2zM16 13l2.5 5M16 13l-.5-1.5; ${PANTS}/2.6 M16 11.7l-4.7 1.8 1 4.3; s6/1.8 M12.7 18.5h-1.7; ${shirts[who]}/4.2 M11.3 8.5l3.7 1.8; ${sleeves[who]}/1.9 M10.3 8.7l-1.3 2; y2/1.8 M8.7 11.2H7; ${mini(8, 4.9, who, { scale: 0.36, over: `${{ p: "s2", m: "b4", w: "r2" }[who]} M3.5 10Q4 1.7 12.5 1.5q8.7.5 9 8.5z` })}`
const bikeBack = `n2 M0 23.5L5.5 9.5q1-1.7 2.3-.3l2.2 2.5L15.5 2.7q1-1.4 2 0L24 13.5v10z; s1 M13 6.8l2.5-4.1q1-1.4 2 0l2.7 4.5-2 1.5-1.7-1.2-1.7 1.2z`

const swimmer = (who: Who) =>
  `${shirts[who]}/4.6 M12.5 14.5l5.5.500; y2/2.6 M12 13.2L9 7.2 3.3 9.5; ${mini(7.3, 13.3, who, { scale: 0.42, hair: { p: hair.crop("s2"), m: hair.crop("b4"), w: hair.crop("v4") }[who] })}; b2 M0 17q2-1.7 4 0t4 0 4 0 4 0 4 0 4 0v3.5q0 2.5-2.5 2.5h-19Q0 23 0 20.5z; s0/1.3 M4 20q1.5 1 3 0t3 0M14 20q1.5 1 3 0t3 0`

const basketball =
  "o2 c4 18 3.2; n4/.8 M4 14.9v6.2M.9 18h6.2M1.8 15.8q2.2 2.2 0 4.4M6.2 15.8q-2.2 2.2 0 4.4"

const figures: Drawings = {
  ...gendered("💆", (who) =>
    bust(who, {
      look: look.closed,
      props:
        "%y3 M3.7 12.3Q1.5 6 4.5 3.3q1-1 1.8 0l1.5-2q1-.9 1.7 0 .7.900 0 1.8L6.8 6.3q.7 3-.6 6.2-1.3.9-2.5-.2z",
    })
  ),
  ...gendered("💇", (who) =>
    bust(who, {
      look: look.closed,
      props:
        "s3/1.7 M12 6.7L21 2.7M12 2.5l9 4.5; r2/1.5 M22 .9a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 1 0 0-3.2zM22 6a1.6 1.6 0 1 0 0 3.2A1.6 1.6 0 1 0 22 6z",
    })
  ),
  ...facingRight(gendered("🚶", walking)),
  ...gendered("🧍", (who) => `${arms(who)}; ${standing(who)}`),
  ...facingRight(gendered("🧎", kneeling)),
  ...facingRight(role("🦯", cane)),
  ...facingRight(role("🦼", (who) => wheelchair(who, true))),
  ...facingRight(role("🦽", (who) => wheelchair(who, false))),
  ...facingRight(gendered("🏃", running)),
  "🧑‍🩰": `y2/2.2 M12.7 13L13 22.5M13 13.5l7-4.5; p3/1.8 M13 21.5v1.3M20.3 8.8l1.2-.8; p2 M9 12.5l7-.5q2.5 1.5 3 3-6 2.5-13 0 .5-1.7 3-2.5z; p3/4 M12.3 9.5l.2 2.5; y2/1.7 M11 9L7.5 6l3-4M14 9l4-1.7 2.5-3.5; ${mini(12.2, 5.2, "w", { scale: 0.32, hair: { back: "n4 c12 1.5 3.5", front: hair.crop().front! } })}`,
  "💃": `y2/2 M11 9.5L6 11 3.5 7.5M14.3 9.5L18 6.5 16.5 2.5; y2/2.2 M11.5 18l-2 4.3M14 17.5l3 4; r2/2 M9.3 22.5l-1.2.2M17.2 22l1-.2; r3 M10.5 8.2h4.2l.6 4.3q5.7 1.5 6.7 5.5-3 .8-5 0-1.5 1.7-4 1.7-1.5 1.2-4 .8-2.5 1-5.5.200Q5 15 9.7 12.5z; r2/1.3 M12 13.5q-.5 3-3 5M14 13.7q1.3 2.3 3 3.5; ${mini(12.3, 4.9, "w", { scale: 0.36, look: look.glad, over: "r2 c18.5 7 2.5" })}`,
  "🕺": `v3/2 M13.5 9.5l4-3; y2/1.9 M18.2 5.7L19.5 2.5; v4/2.8 M12.5 15.5l3.5 2.7.500 3.5M11.3 15.5L9 21.3; s6/2 M16.7 22.3h1.6M8.7 22.2H7; v3/5 M11.7 10.8l.3 3.5; y1/1.3 M11.5 9v3; v3/2 M10 10.5l-3.2 2; y2/1.9 M6.3 12.8L5.5 15; ${mini(11, 4.9, "m", { look: look.glad })}`,
  "🕴️": `s2 e12 22.3 5.5 1.2; s6/2.5 M11 14.5v4.8M13.2 14.5v4.8; s6 M9.3 7.8h5.4q1.8.2 1.8 2v5.7h-9V9.8q0-1.8 1.8-2z; s0 M10.7 7.7h2.6L12 11.5z; r2/.8 M12 8.5v2; ${mini(12, 4.2, "m", { scale: 0.32, look: "s6 r5 11.5 6 4 1.5; s6 r13 11.5 6 4 1.5; s6/1.5 M8 12h8; k/1.6 M10 18.7h4", over: "s6 M5 7Q5 .5 12 .5T19 7z; s6 e12 7.5 10.5 2" })}`,
  ...gendered("👯", (who) => {
    const one = `y2/1.8 M9.6 10.5l-2.5 3 1.5 2M14.4 10.5l2.5 3-1.5 2; y2/2.2 M10.7 16.5v5M13.3 16.5v5; s6/2 M10.7 21v1.3M13.3 21v1.3; s6 M10 9.5h4q.8 0 .8.8l.3 6.5q0 1.2-1.1 1.2h-4q-1.1 0-1.1-1.2l.3-6.5q0-.8.8-.8z; ${mini(12, 6, who, { look: look.glad, over: "%s6 M8.5 4.5Q4.5-2 6.2-5.5q1.7-1.5 3 .5 2 4 1.5 9z" })}`
    return `[t-5.5 0; ${one}; ]; [t5.5 0; ${one}; ]`
  }),
  ...gendered("🧖", (who) =>
    bust(who, {
      shirt: "y2",
      outfit: "s1 M2 23.4q-.2-3.5 1.6-5.4h16.8q1.8 1.9 1.6 5.4z",
      look: look.closed,
      over:
        who === "w"
          ? "s1 M3.7 10Q1.5.5 12.5.700q10.5.3 7.8 9.3-8-2.5-16.6 0z; s2/1.5 M6 8q2.5-5.5 9.5-5.7"
          : "",
      scene: "%s2/1.7 M2.3 11q-1.5-2 0-4t0-4",
    })
  ),
  ...gendered(
    "🧗",
    (who) =>
      `n3 M0 0h6.5l1.5 3-1.3 4.5 2.3 4-1.5 4.5 2 4L8 24H0z; n4/1 M3 5.5l3 1.5M2 13l4.5-1M3.5 19.5L7 18.5; r2/1.2 M18 0v24; y2/2 M13.5 9.5L9 7M15.5 10l3-4.5; ${PANTS}/2.6 M14.5 15.7l-4.2 1L9.3 20M15.5 15.7l1.5 4 -1.5 2.5; ${shirts[who]}/4.7 M14.5 11.5l.3 3; ${mini(13.3, 5.5, who, { scale: 0.36, over: `${{ p: "s3", m: "b2", w: "r2" }[who]} M3.5 10Q4 1.7 12 1.5q8 .2 8.5 8.5z` })}`
  ),
  "🤺": `s4/1.2 M7.2 11.3L.9 5.5; s1/2 M10 11.3l-2.5.5M15 10.5l4.2-1.2 1-3.3; s1/2.8 M13.5 16l-4.7 1.5-.5 4M14.3 16l3.3 3 3 2.5; s5/2 M8 22.3H6.5M21 22l1.3-.5; s1/5 M12.7 11.5l1 3.5; s2/1.2 M12.5 9.5l.7 6; s4 q11.7 5.7 3 3.5; s2/.8 M9.5 5h3.5M9.5 6.7h3.5`,
  "🏇": `n3 M2 11.5l4-4.7q2.5.7 3.5 4.2h7.5q2.3.5 3 2.5l2.5 1.5-1 3.5-2-2-.5 1.5 1.7 3.3H18l-2-4H9.5l-1.7 2.5H4.5l1.7-3.5q-.5-2-.7-3.5l-2 .7q-1.7-.5-1.5-2z; n5/1.3 M6.5 6.5L8.5 10M20.5 13.5l2.7 2.5; ${PANTS}/2.2 M15 9.5l-3.5 1 .5 3; r2/3.8 M12.5 6l2.3 2.3; r3/1.7 M11.5 6.3L9.5 9; ${mini(10.5, 3.5, "m", { scale: 0.27, over: "y3 M3 10.5Q3.5 1.5 12 1.5t9 9z; y4/2 M1.5 11h9" })}`,
  "⛷️": `r2/1.5 M1.5 18.5l16 4.7M5 15.5l16 4.5; s4/1.1 M7.5 9L4.5 17M19 8l-3.3 9.5; ${PANTS}/2.8 M14 13.2l-3.5 2 1 4; b3/4.8 M12.3 9l1.5 3.5; b4/2 M11 9.5l-3.2.5M14 9l4-.7; ${mini(10.3, 4.9, "m", { scale: 0.36, over: "r2 M3.5 10.5Q4 1.7 12 1.5q8 .2 8.5 9z; y3 r2.5 10.5 16 5 2; r2 c12 1 2" })}`,
  "🏂": `o3/2.6 M2.5 17.5l17 5; ${PANTS}/2.8 M14 13.5l-5 1.5-.5 3.5M14.7 14l1.3 3-1.5 3; b3/4.8 M12.5 9l1.7 3.5; b4/2 M11.3 9.2L7.5 11M14.2 8.5l4.3-2.2; ${mini(10.5, 4.9, "m", { scale: 0.36, over: "v3 M3.5 10.5Q4 1.7 12 1.5q8 .2 8.5 9z; y3 r2.5 10.5 16 5 2" })}`,
  ...gendered(
    "🏌",
    (who) =>
      `s4/1.3 M14.5 8.5L22 2.5M22 2.5l1 2; ${PANTS}/2.7 M11.5 15.5l-1.5 6M13.2 15.5l2.3 6; s6/1.9 M9.5 22.3H8M16 22.2h1.5; ${shirts[who]}/5 M12 11l.3 3.5; ${sleeves[who]}/2 M10.5 10l3 .5; y2/1.9 M14 10l1.2-1.8; s1 c3 21.7 1.5; ${mini(10.7, 5, who, { over: who === "p" ? "" : `${who === "m" ? "r2" : "s1"} M3.5 10Q4 1.7 12 1.5q8 .2 8.5 8.5z` })}`
  ),
  ...gendered(
    "🏄",
    (who) =>
      `b2 M0 18.5q3.5-2 7 0t7 0 10-.5v3q0 2.5-2.5 2.5h-19Q0 23.5 0 21z; ${{ p: "o2", m: "g2", w: "p2" }[who]} M1.5 20.5Q9.5 21 22.5 14q.7 2-4 4.7-8 4.3-14.5 3.3-2-.5-2.5-1.5z; ${PANTS}/2.7 M12.5 13l-3.7 2 .5 4M14 13l2.7 2-.3 2.5; ${shirts[who]}/4.7 M11 8.7l1.7 3; ${sleeves[who]}/1.9 M9.7 9l-3 1M12.7 8l3.5-.7; y2/1.8 M6 10.3l-2.5-.6M17 7l2.7.7; ${mini(9, 4.7, who, { scale: 0.36 })}`
  ),
  ...gendered(
    "🚣",
    (who) =>
      `n3/1.7 M7.5 10.5L2.5 21; n3 M1.3 20l3 1-1.3 3H.5z; ${shirts[who]}/4.8 M13.5 10.5l.5 4; ${sleeves[who]}/2 M12.5 10.7L9.5 12.5; y2/1.9 M9 12.5l-1.8-.5; ${mini(12.3, 5, who)}; r3 M1 15.5h22q.7.200.3 1.2-1.8 4.3-5 4.3H6.5q-4.3 0-5.8-4.3-.4-1 .3-1.2z; r2 M.9 15.3h22.2v1.9H.9z; b2 M2 21.5q2-1.3 4 0t4 0 4 0 4 0 4 0v1.5q0 .5-.5.5h-19Q2 23.5 2 23z`
  ),
  ...gendered("🏊", swimmer),
  ...gendered(
    "⛹",
    (who) =>
      `${basketball}; ${sleeves[who]}/2 M14 10l3 1.7; y2/1.9 M17.5 12l1.7-1.5; ${PANTS_FAR}/2.7 M14.5 15.5l3 1.7 3.5-1.5; ${PANTS}/2.7 M13.7 15.7L11 18.5l1.5 3.7; ${shirts[who]}/5 M13 11l.8 3.2; y2/1.9 M11.5 11l-3.5 1.5-2.3 1.7; ${mini(12, 5, who)}`
  ),
  ...gendered(
    "🏋",
    (who) =>
      `s4/1.5 M1.5 4.5h21; %s6 r1.5 .8 2.2 7.4 1; %s5 r4 2 1.7 5 .8; ${PANTS}/2.9 M10.5 17.5l-3.5 1v3.5M13.5 17.5l3.5 1v3.5; ${shirts[who]} r8.7 11.5 6.6 7 2; %y2/2.1 M9.3 12.7L6 10.2 7.5 5; ${mini(12, 8.2, who, { look: look.cross })}`
  ),
  ...gendered("🚴", cyclist),
  ...gendered("🚵", (who) => `${bikeBack}; ${cyclist(who)}`),
  ...gendered(
    "🤸",
    (who) =>
      `${sleeves[who]}/2.1 M10.5 12.5l-1.7 4M13.5 12.5l1.7 4; y2/2 M8.5 17.3L7.5 21.5M15.5 17.3l1 4.2; ${PANTS}/2.8 M11.3 8.5L7 6.5 2.7 7M12.7 8.5l4.2-3 4.4.500; s6/2 M2.2 7L1.8 5.5M21.8 6l.4-1.5; ${shirts[who]}/5.2 M12 9.3v2.7; ${mini(12, 17, who, { turn: 180, scale: 0.36 })}`
  ),
  ...gendered("🤼", (who) => {
    const one = (c: string, d: string) =>
      `${PANTS}/2.7 M8 15l-3.5 2.5L3 22M8.5 15.5l1.3 3-.8 3.5; ${c}/4.8 M9 10.5l-1 3.5; ${d}/2 M10 10.5l3 1.5; ${mini(9.5, 6, who, { scale: 0.35, look: "" })}`
    return `${one(shirts[who], sleeves[who])}; [m; ${one("o3", "o4")}; ]`
  }),
  ...gendered(
    "🤽",
    (who) =>
      `y3 c4.5 5.5 3.3; y4/.9 M1.8 4.2q2.7 1 5.4 0M1.8 6.8q2.7-1 5.4 0; y2/2.4 M9.5 14l-3-1.5-.5-4M15 14l4 2.3; ${shirts[who]}/5.5 M12.3 14.7v3.3; ${mini(12.5, 8, who, { scale: 0.42, look: look.glad, over: `${{ p: "g4", m: "b4", w: "p3" }[who]} M3.3 11Q3.5 1.5 12 1.3q8.5.2 8.7 9.7-8.7-2-17.4 0z` })}; b2 M0 17q2-1.7 4 0t4 0 4 0 4 0 4 0 4 0v3.5q0 2.5-2.5 2.5h-19Q0 23 0 20.5z; s0/1.3 M4 20q1.5 1 3 0t3 0M14 20q1.5 1 3 0t3 0`
  ),
  ...gendered(
    "🤾",
    (who) =>
      `r2 c3.5 5 2.5; r3/.9 M1.5 5h4; y2/2 M11 9.5L7 9.7 4.7 7M14.5 9.5l3.5 1.5 2.5-1.5; ${PANTS_FAR}/2.7 M14.5 15l3.3 1.5 3.2 2; ${PANTS}/2.7 M13.7 15.3L10 17l-1.5 4; s6/2 M8 21.8l-1.3.2M21.5 19l.8-1; ${shirts[who]}/5 M12.7 10.7l1 3; ${mini(11.5, 4.9, who)}`
  ),
  ...gendered("🤹", (who) =>
    bust(who, {
      tall: true,
      shirt: "s1",
      outfit: "%r3/1.7b M8 15.5v8; r2+.5 M12 18l-2-1.2v2.4zM12 18l2-1.2v2.4z",
      look: look.glad,
      over: "s6 M5.5 6.5V1.7Q6 0 12 0t6.5 1.7v4.8z; s6 e12 7 10 2; r2/1.5b M5.5 4.7q6.5 1.2 13 0",
      props: `r2 c2.5 9 2; g3 c6.5 2.7 2; b3 c21 7 2; ${at(3.2, 18, 0.32, `[m; ${spread()}; ]`, -10)}; ${at(20.8, 18, 0.32, spread(), 10)}`,
    })
  ),
  ...gendered(
    "🧘",
    (who) =>
      `%y2/2 M8 12.5L4.7 15.2 3.5 18; ${PANTS}/3.6 M9 20.5l-4.5-.7M15 20.5l4.5-.7M7.5 20.5h9; y2/1.9 M9.5 21.3h-2.2M14.5 21.3h2.2; ${shirts[who]} r8.4 10.5 7.2 9 2.2; ${mini(12, 6, who, { scale: 0.44, look: look.closed })}`
  ),
  "🛀": `s3/1.6 M20.5 13V4.5Q20.3 2 17.7 2q-2.3.2-2.5 2.5; s3 M13 4h4.5v1.5H13z; ${mini(7, 8.5, "p", { scale: 0.45, look: look.closed, over: "p2 M3.3 11Q3.5 1.5 12 1.3q8.5.2 8.7 9.7-8.7-2-17.4 0z" })}; b1 c12.5 12 2.3; b1 c15.5 12.2 1.8; b1 c17.8 12.5 1.2; s2 M1 12.5h22v1.5q-.3 7-6 7H7q-5.7 0-6-7z; s1 r.5 11.8 23 2.4 1.2; s3/1.8 M6 21.5v1M18 21.5v1`,
  "🛌": `n3 r.7 5.5 2.3 16.5 1; n3 r21 11.5 2.3 10.5 1; n4 r1 18 22 2.5 .7; s1 r3.5 10.5 7 5 1.8; ${at(7, 11, 0.42, head({ hair: hair.bob(), look: look.closed }))}; b3 M9.5 18.5q-.5-4.5 3-5.7l7-.3q2.5.3 2.5 2.5v3.5z; b2 M9.5 13.5q1.5-1.5 4-1.3l-1 6.3h-3z`,
}

const holding = (left: Who, right: Who) =>
  `${sleeves[left]}/1.9 M3 11.2l-.6 2.3; y2/1.9 M2.3 14.3v1.6; ${sleeves[right]}/1.9 M21 11.2l.6 2.3; y2/1.9 M21.7 14.3v1.6; ${sleeves[left]}/1.9 M9.7 11.2l1 2.3; ${sleeves[right]}/1.9 M14.3 11.2l-1 2.3; y2/2 M11 14.5l1 1.3 1-1.3; ${standing(left, 6.4)}; ${standing(right, 17.6)}`

const pair = (left: Who, right: Who, kiss: boolean) => {
  const eyes = kiss ? look.closed.split(";")[0]! : "%k/2 M8.9 13.6v-1"
  const mouth = kiss
    ? "k/1.7 M15 17.5q1.5-.9 2.7-.2"
    : "k/1.6 M10.3 17.3q2.7 1.7 5 0"
  const one = (who: Who) =>
    `[t-5.7 4 s.62; ${bust(who, { look: `[t3 0; ${eyes}; ]; ${mouth}` })}; ]`
  return `${one(left)}; [m; ${one(right)}; ]; ${at(12, 5, 0.4, heart("p3"))}`
}

const boy = `${bust("m", { shirt: "o2", look: look.glad })}`
const girl = `${bust("w", { shirt: "p2", look: look.glad, hair: { back: "%n4 M5.5 8.5Q1 7 .9 12q-.2 4.6 1.4 7.6.8 1.3 1.7 0 2-3.5 2.2-8z", front: hair.bob().front! }, over: "%r2 c3.9 9.6 1.4" })}`
const child = `${bust("p", { shirt: "t2", look: look.glad })}`
const kids = { b: boy, g: girl, c: child } as const

const family = (adults: string, children: string) => {
  const grown = Array.from(adults) as Who[]
  const small = Array.from(children) as (keyof typeof kids)[]
  const places =
    grown.length === 2
      ? [
          [6.5, 9, 0.56],
          [17.5, 9, 0.56],
        ]
      : small.length === 1
        ? [[8.7, 10, 0.72]]
        : [[12, 8.7, 0.66]]
  const kidPlaces =
    grown.length === 1 && small.length === 1
      ? [[17.5, 16.7, 0.52]]
      : small.length === 1
        ? [[12, 17.2, 0.5]]
        : [
            [6.7, 17.5, 0.47],
            [17.3, 17.5, 0.47],
          ]
  return [
    ...grown.map((who, index) => {
      const [x, y, scale] = places[index]!
      return at(x!, y!, scale!, bust(who))
    }),
    ...small.map((kid, index) => {
      const [x, y, scale] = kidPlaces[index]!
      return at(x!, y!, scale!, kids[kid])
    }),
  ].join("; ")
}

const J = "\u200d"
const EMOJI = { m: "👨", w: "👩", p: "🧑", b: "👦", g: "👧", c: "🧒" } as const
const households = [
  ["mw", "b g gb bb gg"],
  ["mm", "b g gb bb gg"],
  ["ww", "b g gb bb gg"],
  ["m", "b bb g gb gg"],
  ["w", "b bb g gb gg"],
  ["pp", "c cc"],
  ["p", "c cc"],
] as const
const families: Drawings = Object.fromEntries(
  households.flatMap(([adults, sets]) =>
    sets.split(" ").map((children) => [
      Array.from(adults + children)
        .map((key) => EMOJI[key as keyof typeof EMOJI])
        .join(J),
      family(adults, children),
    ])
  )
)

const shadow = (color = "s4") =>
  `${color} c12 8 6; ${color} M2 22.8q-.2-7.3 6.8-7.8h6.4q7 .5 6.8 7.8z`

const together: Drawings = {
  "🧑‍🤝‍🧑": holding("p", "p"),
  "👭": holding("w", "w"),
  "👫": holding("w", "m"),
  "👬": holding("m", "m"),
  "💏": pair("p", "p", true),
  "👩‍❤️‍💋‍👨": pair("w", "m", true),
  "👨‍❤️‍💋‍👨": pair("m", "m", true),
  "👩‍❤️‍💋‍👩": pair("w", "w", true),
  "💑": pair("p", "p", false),
  "👩‍❤️‍👨": pair("w", "m", false),
  "👨‍❤️‍👨": pair("m", "m", false),
  "👩‍❤️‍👩": pair("w", "w", false),
  ...families,
  "👪": family("mw", "b"),
  "🗣️": "s4 M10 2q7 0 8 6.5l1.7 3.2q.3.800-.5 1l-1.2.4v2.7q-.2 2-2.2 2.1l-2.3.1v5H5.5v-5.2Q1.5 15 1.5 10.3 1.8 2.3 10 2z; s4/1.8 M20.8 15.5l2-.6M20.7 18.3l1.7 1",
  "👤": shadow(),
  "👥": `${at(16.7, 10.5, 0.72, shadow("s3"))}; ${at(8.2, 12.8, 0.8, shadow("s4"))}`,
  "🫂": "b3 c15.7 6.3 4.5; b3 M9 22.8q-.5-10.5 6.5-11 7.3.3 7 11z; b2 c8.3 7.3 4.5; b2 M1 22.8q-.3-9.7 6.5-10 4.5.2 6.5 4l4-1q1.5-.2 1.8 1 .2 1.2-1.2 1.7l-6.1 2v2.3z; b1/1.1 M12.7 17.2l5-1.3",
  "👣": "s5 M9 3.5q3.2 1 2.7 5.5-.3 2.3-1.7 4.5-.7 3-2.7 2.7-2.3-.5-2-3Q4 10.3 4.8 7 6 3.3 9 3.5z; s5 c5.2 3.8 1.3; s5 c3.3 6 1; s5 c7.5 1.7 1.3; s5 M17 10.5q2.7.3 3.3 3.8.4 3-1.3 5.7-.2 2.7-2.3 2.8-2 0-2.3-2.8-1.3-2.5-1.5-4.5Q13 11 17 10.5z; s5 c17.5 8.5 1.3; s5 c20 10 1.2; s5 c21.8 12 .9",
  "🫆": "v3/1.6 M4 7.5Q7 2.5 12 2.3q4.5 0 7.3 3.5M2.8 12Q3.5 7 9 5.7q8-1.5 11 5 .7 2.5.500 5.5M5 18.5q1.5-3 1.2-6.5.5-4 5.5-4.5 5.5.3 6 6 0 4-1.2 7M8.5 20.7q1.7-4.2 1.5-8.2.2-2 2-2 2 .1 2 2.5 0 5-2 9M17 21",
}

export default { ...figures, ...together }
