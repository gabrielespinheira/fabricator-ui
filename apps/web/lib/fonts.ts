import {
  Geist as FontGeist,
  Inter as FontSans,
  Noto_Sans as FontNotoSans,
  Noto_Sans_Arabic as FontNotoSansArabic,
  Noto_Sans_Hebrew as FontNotoSansHebrew,
} from "next/font/google"
import localFont from "next/font/local"
import { cn } from "cn"

// Keep the optical axis available for UI labels and display sizes.
const fontSans = FontSans({
  subsets: ["latin"],
  variable: "--font-sans",
  style: ["normal", "italic"],
  axes: ["opsz"],
})

const fontHeading = FontSans({
  subsets: ["latin"],
  variable: "--font-heading",
  axes: ["opsz"],
})

// The Look's other typefaces (data-font in app/fabricator-site.css). They
// load only when picked. SF Pro is the Apple system font, with Inter behind it.
const fontInter = FontSans({
  subsets: ["latin"],
  variable: "--font-inter",
  style: ["normal", "italic"],
  axes: ["opsz"],
  preload: false,
})

const fontGeist = FontGeist({
  subsets: ["latin"],
  variable: "--font-geist",
  preload: false,
})

const fontNotoSans = FontNotoSans({
  subsets: ["latin"],
  variable: "--font-noto-sans",
  style: ["normal", "italic"],
  preload: false,
})

// Every block of code, under every typeface (CODE_FONT_FAMILY in
// registry/fabricator/package-fonts.ts), from the files the packages ship.
const fontCode = localFont({
  src: [
    {
      path: "../registry/fabricator/assets/fonts/code/GeistMonoCode.woff2",
      style: "normal",
      weight: "100 900",
    },
    {
      path: "../registry/fabricator/assets/fonts/code/GeistMonoCode-Italic.woff2",
      style: "italic",
      weight: "100 900",
    },
  ],
  variable: "--font-code",
  adjustFontFallback: false,
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
})

// A hand-drawn Canvas (HAND_FONT_FAMILY). It loads only where one is.
const fontHand = localFont({
  src: "../registry/fabricator/assets/fonts/hand/ShantellSansSketch.woff2",
  weight: "400 700",
  variable: "--font-hand",
  adjustFontFallback: false,
  preload: false,
  fallback: ["Comic Sans MS", "cursive"],
})

const fontNotoSansArabic = FontNotoSansArabic({
  subsets: ["latin"],
  variable: "--font-ar",
})

const fontNotoSansHebrew = FontNotoSansHebrew({
  subsets: ["latin"],
  variable: "--font-he",
})

export const fontVariables = cn(
  fontSans.variable,
  fontHeading.variable,
  fontInter.variable,
  fontGeist.variable,
  fontNotoSans.variable,
  fontCode.variable,
  fontHand.variable,
  fontNotoSansArabic.variable,
  fontNotoSansHebrew.variable
)
