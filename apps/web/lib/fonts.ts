import {
  Geist_Mono as FontMono,
  Noto_Sans_Arabic as FontNotoSansArabic,
  Noto_Sans_Hebrew as FontNotoSansHebrew,
  Inter as FontSans,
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

const fontMono = FontMono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400"],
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
  fontMono.variable,
  fontNotoSansArabic.variable,
  fontNotoSansHebrew.variable
)
