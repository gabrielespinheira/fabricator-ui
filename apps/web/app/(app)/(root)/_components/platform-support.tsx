import { GlobeIcon, MonitorIcon, SmartphoneIcon } from "@fabricator-ui/icons"
import {
  AndroidIcon,
  AppleIcon,
  AstroIcon,
  BaseUiIcon,
  ElectronIcon,
  ExpoIcon,
  IosIcon,
  LaravelIcon,
  LinuxIcon,
  NextJsIcon,
  RadixUiIcon,
  ReactIcon,
  TailwindCssIcon,
  TauriIcon,
  TypescriptIcon,
  ViteIcon,
} from "@fabricator-ui/icons/brands"

type Mark = {
  name: string
  icon: React.ComponentType<{ color?: string }>
}

const TARGETS: {
  title: string
  description: string
  icon: React.ComponentType
  marks: Mark[]
}[] = [
  {
    title: "Web",
    description:
      "Next.js, Vite, React Router, TanStack Start, Astro and Laravel, on React 19.",
    icon: GlobeIcon,
    marks: [
      { name: "Next.js", icon: NextJsIcon },
      { name: "Vite", icon: ViteIcon },
      { name: "React", icon: ReactIcon },
      { name: "Astro", icon: AstroIcon },
      { name: "Laravel", icon: LaravelIcon },
    ],
  },
  {
    title: "Desktop",
    description:
      "Electron or Tauri windows on macOS, Windows and Linux, from the same components.",
    icon: MonitorIcon,
    marks: [
      { name: "Electron", icon: ElectronIcon },
      { name: "Tauri", icon: TauriIcon },
      { name: "macOS", icon: AppleIcon },
      { name: "Linux", icon: LinuxIcon },
    ],
  },
  {
    title: "Mobile",
    description:
      "React Native with Expo on iOS, iPadOS and Android: the same names, props and look.",
    icon: SmartphoneIcon,
    marks: [
      { name: "Expo", icon: ExpoIcon },
      { name: "React Native", icon: ReactIcon },
      { name: "iOS", icon: IosIcon },
      { name: "Android", icon: AndroidIcon },
    ],
  },
]

const FOUNDATIONS: Mark[] = [
  { name: "TypeScript", icon: TypescriptIcon },
  { name: "Tailwind CSS v4", icon: TailwindCssIcon },
  { name: "Base UI", icon: BaseUiIcon },
  { name: "Radix", icon: RadixUiIcon },
]

function MarkTile({ name, icon: Icon }: Mark) {
  return (
    <li className="flex flex-col items-center gap-2">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-surface-4 shadow-surface-4 [&_svg]:size-6">
        <Icon color="brand" aria-hidden="true" />
      </span>
      <span className="text-[12px] text-muted-foreground">{name}</span>
    </li>
  )
}

// Where the components run, one card per kind of app, with the frameworks
// and platforms in their brand colours, then what they are built on.
export function PlatformSupport() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-3">
        {TARGETS.map(({ title, description, icon: Icon, marks }) => (
          <section
            key={title}
            aria-label={title}
            className="flex flex-col gap-5 rounded-3xl bg-surface-2 p-6 shadow-surface-2"
          >
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-2 text-[16px] font-semibold [&_svg]:size-[18px] [&_svg]:text-muted-foreground">
                <Icon aria-hidden="true" />
                {title}
              </span>
              <p className="text-[14px] leading-relaxed text-pretty text-muted-foreground">
                {description}
              </p>
            </div>
            <ul
              aria-label={`${title} frameworks and platforms`}
              className="mt-auto flex flex-wrap gap-x-4 gap-y-3"
            >
              {marks.map((mark) => (
                <MarkTile key={mark.name} {...mark} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[13px] text-muted-foreground">
          Built with, on the base you choose
        </span>
        <ul aria-label="Built with" className="flex flex-wrap gap-x-6 gap-y-3">
          {FOUNDATIONS.map(({ name, icon: Icon }) => (
            <li
              key={name}
              className="flex items-center gap-2 text-[14px] font-medium [&_svg]:size-5"
            >
              <Icon color="brand" aria-hidden="true" />
              {name}
            </li>
          ))}
          <li className="flex items-center text-[14px] font-medium">
            React Aria
          </li>
        </ul>
      </div>
    </div>
  )
}
