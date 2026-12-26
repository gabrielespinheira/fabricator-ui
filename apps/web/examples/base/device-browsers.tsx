import { Device } from "@/styles/base-fabricator/ui/device"

const WINDOWS = [
  {
    variant: "safari",
    url: "acme.com/mail",
    title: undefined,
    block: "mail-01",
    alt: "Acme Mail in Safari",
  },
  {
    variant: "chrome",
    url: "https://acme.com/calendar",
    title: "Calendar · Acme",
    block: "calendar-app-01",
    alt: "Acme Calendar in Chrome",
  },
  {
    variant: "windows",
    url: undefined,
    title: "Acme Board",
    block: "board-01",
    alt: "Acme Board in a Windows window",
  },
] as const

export function DeviceBrowsers() {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-(--density-gap-32)">
      {WINDOWS.map(({ variant, url, title, block, alt }) => (
        <Device key={variant} variant={variant} url={url} title={title}>
          <img
            width={2560}
            height={1440}
            loading="lazy"
            decoding="async"
            src={`/blocks/${block}-light.webp`}
            alt={alt}
            className="block w-full dark:hidden"
          />
          <img
            width={2560}
            height={1440}
            loading="lazy"
            decoding="async"
            src={`/blocks/${block}-dark.webp`}
            alt={alt}
            className="hidden w-full dark:block"
          />
        </Device>
      ))}
    </div>
  )
}
