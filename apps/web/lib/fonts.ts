import {
  Geist as FontGeist,
  Geist_Mono as FontMono,
  Inter as FontSans,
  Noto_Sans as FontNotoSans,
  Noto_Sans_Arabic as FontNotoSansArabic,
  Noto_Sans_Hebrew as FontNotoSansHebrew,
  Noto_Sans_Mono as FontNotoSansMono,
} from "next/font/google"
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

const fontMono = FontMono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

// Code beside Noto Sans (TYPEFACE_FIT in registry/fabricator/typeface.ts).
const fontNotoSansMono = FontNotoSansMono({
  subsets: ["latin"],
  variable: "--font-noto-sans-mono",
  preload: false,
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
  fontMono.variable,
  fontNotoSansMono.variable,
  fontNotoSansArabic.variable,
  fontNotoSansHebrew.variable
)
