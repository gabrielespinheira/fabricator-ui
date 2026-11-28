import Image from "next/image"

import { cn } from "@/lib/utils"
import { blockPreviews } from "@/app/(app)/blocks/_lib/block-previews"

import { PhoneApp } from "./phone-app"

const THEMES = [
  { theme: "light", className: "dark:hidden" },
  { theme: "dark", className: "hidden dark:block" },
] as const

function BlockPicture({
  name,
  sizes,
  isPreloaded = false,
}: {
  name: string
  sizes: string
  isPreloaded?: boolean
}) {
  const previews = blockPreviews[name]
  if (!previews) throw new Error(`Missing block pictures for ${name}`)
  return THEMES.map(({ theme, className }) => (
    <Image
      key={theme}
      src={previews[theme]}
      alt=""
      sizes={sizes}
      preload={isPreloaded}
      className={cn("block h-auto w-full", className)}
    />
  ))
}

function WindowFrame({
  title,
  isBrowser = false,
  className,
  children,
}: {
  title: string
  isBrowser?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl bg-surface-3 shadow-[0_30px_60px_-24px_rgb(0_0_0/0.35)] ring-1 ring-black/5 dark:ring-white/10",
        className
      )}
    >
      <div className="flex h-8 items-center gap-1.5 px-3">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
        <span
          className={cn(
            "mx-auto truncate text-[11px] text-foreground/75",
            isBrowser && "rounded-md bg-foreground/[0.05] px-16 py-0.5"
          )}
        >
          {title}
        </span>
        <span className="w-10" />
      </div>
      {children}
    </div>
  )
}

// The same product on a desktop window, a browser and a phone. The windows
// are captured blocks; the phone is drawn live with the components.
export function DeviceHero() {
  return (
    <figure className="relative mx-auto aspect-square w-full max-w-6xl sm:aspect-[16/9]">
      <figcaption className="sr-only">
        A finance dashboard in a browser, a mail app in a desktop window and an
        inbox on a phone, all built with Fabricator UI.
      </figcaption>
      <WindowFrame
        title="Acme Mail"
        className="absolute top-[12%] left-0 hidden w-[52%] opacity-95 sm:block"
      >
        <BlockPicture name="mail-01" sizes="(min-width: 1152px) 600px, 52vw" />
      </WindowFrame>
      <WindowFrame
        title="acme.com/dashboard"
        isBrowser
        className="absolute top-0 left-0 w-[92%] sm:left-[22%] sm:w-[62%]"
      >
        <BlockPicture
          name="finance-01"
          sizes="(min-width: 1152px) 720px, 62vw"
          isPreloaded
        />
      </WindowFrame>
      <PhoneApp className="absolute right-0 bottom-0 w-[46%] max-w-[17rem] sm:bottom-[-4%] sm:w-[24%]" />
    </figure>
  )
}
