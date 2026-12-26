"use client"

import * as React from "react"
import {
  BellIcon,
  CalendarIcon,
  CameraIcon,
  ChartColumnIcon,
  ClockIcon,
  CloudIcon,
  CreditCardIcon,
  FolderIcon,
  GiftIcon,
  GlobeIcon,
  HeartIcon,
  HouseIcon,
  InboxIcon,
  LockIcon,
  MessageCircleIcon,
  PauseIcon,
  PlayIcon,
  RocketIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  ShoppingCartIcon,
  SparklesIcon,
  StarIcon,
  UserIcon,
  WalletIcon,
} from "@fabricator-ui/icons"
import {
  AndroidIcon,
  AnthropicIcon,
  AppleIcon,
  BunIcon,
  ClaudeIcon,
  CursorIcon,
  DiscordIcon,
  DropboxIcon,
  FigmaIcon,
  GithubIcon,
  GoogleIcon,
  InstagramIcon,
  LinearIcon,
  NextJsIcon,
  NotionIcon,
  OpenaiIcon,
  ReactIcon,
  ShopifyIcon,
  SpotifyIcon,
  StripeIcon,
  SupabaseIcon,
  TailwindCssIcon,
  TrelloIcon,
  TypescriptIcon,
  VercelIcon,
  WhatsappIcon,
  YoutubeIcon,
} from "@fabricator-ui/icons/brands"
import {
  BookIcon as BookDuotoneIcon,
  BriefcaseIcon as BriefcaseDuotoneIcon,
  CalendarIcon as CalendarDuotoneIcon,
  CameraIcon as CameraDuotoneIcon,
  CloudIcon as CloudDuotoneIcon,
  CodeIcon as CodeDuotoneIcon,
  CreditCardIcon as CreditCardDuotoneIcon,
  FolderIcon as FolderDuotoneIcon,
  GiftIcon as GiftDuotoneIcon,
  GlobeIcon as GlobeDuotoneIcon,
  HouseIcon as HouseDuotoneIcon,
  InboxIcon as InboxDuotoneIcon,
  LockIcon as LockDuotoneIcon,
  MessageCircleIcon as MessageCircleDuotoneIcon,
  RocketIcon as RocketDuotoneIcon,
  SearchIcon as SearchDuotoneIcon,
  SendIcon as SendDuotoneIcon,
  SettingsIcon as SettingsDuotoneIcon,
  SparklesIcon as SparklesDuotoneIcon,
  TerminalIcon as TerminalDuotoneIcon,
  UsersIcon as UsersDuotoneIcon,
  WalletIcon as WalletDuotoneIcon,
} from "@fabricator-ui/icons/duotone"
import {
  ArtistPaletteEmoji,
  AvocadoEmoji,
  BirthdayCakeEmoji,
  BullseyeEmoji,
  CatFaceEmoji,
  ClappingHandsEmoji,
  FaceWithTearsOfJoyEmoji,
  FireEmoji,
  FlagBrazilEmoji,
  FoxEmoji,
  HotBeverageEmoji,
  PartyPopperEmoji,
  PizzaEmoji,
  RainbowEmoji,
  RedHeartEmoji,
  RobotEmoji,
  RocketEmoji,
  SmilingFaceWithSunglassesEmoji,
  StarStruckEmoji,
  SunflowerEmoji,
  TechnologistEmoji,
  ThumbsUpEmoji,
  TrophyEmoji,
  TropicalFishEmoji,
  UnicornEmoji,
  VideoGameEmoji,
} from "@fabricator-ui/icons/emoji"
import {
  FileDockerIcon,
  FileGitIcon,
  FileImageIcon,
  FileJsonIcon,
  FileKotlinIcon,
  FileMarkdownIcon,
  FileNextIcon,
  FilePdfIcon,
  FilePythonIcon,
  FileReactTypescriptIcon,
  FileRustIcon,
  FileSvelteIcon,
  FileSvgIcon,
  FileSwiftIcon,
  FileTailwindIcon,
  FileVideoIcon,
  FileViteIcon,
  FileVueIcon,
  FileYamlIcon,
  FileZipIcon,
  FolderGithubIcon,
  FolderImageIcon,
  FolderJsonIcon,
  FolderPackageIcon,
} from "@fabricator-ui/icons/files"
import {
  BellIcon as BellFillIcon,
  BookmarkIcon as BookmarkFillIcon,
  ChartPieIcon as ChartPieFillIcon,
  CoffeeIcon as CoffeeFillIcon,
  HeartIcon as HeartFillIcon,
  ImageIcon as ImageFillIcon,
  LayersIcon as LayersFillIcon,
  MapPinIcon as MapPinFillIcon,
  MicIcon as MicFillIcon,
  MoonIcon as MoonFillIcon,
  MusicIcon as MusicFillIcon,
  PaletteIcon as PaletteFillIcon,
  PhoneIcon as PhoneFillIcon,
  PlaneIcon as PlaneFillIcon,
  ShieldIcon as ShieldFillIcon,
  SmileIcon as SmileFillIcon,
  StarIcon as StarFillIcon,
  SunIcon as SunFillIcon,
  TagIcon as TagFillIcon,
  ThumbsUpIcon as ThumbsUpFillIcon,
  VideoIcon as VideoFillIcon,
  ZapIcon as ZapFillIcon,
} from "@fabricator-ui/icons/fill"

import { useSiteSettings } from "@/lib/site-settings"
import { useMediaQuery } from "@/hooks/use-media-query"
import { Button } from "@/styles/base-fabricator/ui/button"

type Row = {
  label: string
  direction: "left" | "right"
  seconds: number
  icons: React.ReactNode[]
}

const ROWS: Row[] = [
  {
    label: "Outline",
    direction: "left",
    seconds: 70,
    icons: [
      HouseIcon,
      SearchIcon,
      BellIcon,
      InboxIcon,
      SendIcon,
      MessageCircleIcon,
      CalendarIcon,
      ClockIcon,
      UserIcon,
      SettingsIcon,
      ChartColumnIcon,
      WalletIcon,
      CreditCardIcon,
      ShoppingCartIcon,
      GiftIcon,
      StarIcon,
      HeartIcon,
      FolderIcon,
      CloudIcon,
      LockIcon,
      CameraIcon,
      GlobeIcon,
      RocketIcon,
      SparklesIcon,
    ].map((Icon, index) => <Icon key={index} />),
  },
  {
    label: "Brand marks",
    direction: "right",
    seconds: 80,
    icons: [
      GithubIcon,
      FigmaIcon,
      LinearIcon,
      NotionIcon,
      StripeIcon,
      VercelIcon,
      SupabaseIcon,
      OpenaiIcon,
      ClaudeIcon,
      AnthropicIcon,
      CursorIcon,
      GoogleIcon,
      AppleIcon,
      AndroidIcon,
      ReactIcon,
      NextJsIcon,
      TypescriptIcon,
      TailwindCssIcon,
      BunIcon,
      SpotifyIcon,
      DiscordIcon,
      ShopifyIcon,
      DropboxIcon,
      TrelloIcon,
      YoutubeIcon,
      InstagramIcon,
      WhatsappIcon,
    ].map((Icon, index) => <Icon key={index} color="brand" />),
  },
  {
    label: "Duotone",
    direction: "left",
    seconds: 64,
    icons: [
      HouseDuotoneIcon,
      InboxDuotoneIcon,
      SendDuotoneIcon,
      MessageCircleDuotoneIcon,
      CalendarDuotoneIcon,
      UsersDuotoneIcon,
      SettingsDuotoneIcon,
      SearchDuotoneIcon,
      WalletDuotoneIcon,
      CreditCardDuotoneIcon,
      GiftDuotoneIcon,
      FolderDuotoneIcon,
      CloudDuotoneIcon,
      LockDuotoneIcon,
      CameraDuotoneIcon,
      GlobeDuotoneIcon,
      RocketDuotoneIcon,
      SparklesDuotoneIcon,
      CodeDuotoneIcon,
      TerminalDuotoneIcon,
      BookDuotoneIcon,
      BriefcaseDuotoneIcon,
    ].map((Icon, index) => <Icon key={index} />),
  },
  {
    label: "Files and folders",
    direction: "right",
    seconds: 74,
    icons: [
      FileReactTypescriptIcon,
      FileNextIcon,
      FileViteIcon,
      FileTailwindIcon,
      FileJsonIcon,
      FileMarkdownIcon,
      FileSvgIcon,
      FileImageIcon,
      FilePdfIcon,
      FilePythonIcon,
      FileRustIcon,
      FileSwiftIcon,
      FileKotlinIcon,
      FileVueIcon,
      FileSvelteIcon,
      FileDockerIcon,
      FileGitIcon,
      FileYamlIcon,
      FileZipIcon,
      FileVideoIcon,
      FolderGithubIcon,
      FolderImageIcon,
      FolderJsonIcon,
      FolderPackageIcon,
    ].map((Icon, index) => <Icon key={index} size={28} />),
  },
  {
    label: "Fill",
    direction: "left",
    seconds: 68,
    icons: [
      BellFillIcon,
      BookmarkFillIcon,
      ChartPieFillIcon,
      CoffeeFillIcon,
      HeartFillIcon,
      ImageFillIcon,
      LayersFillIcon,
      MapPinFillIcon,
      MicFillIcon,
      MoonFillIcon,
      MusicFillIcon,
      PaletteFillIcon,
      PhoneFillIcon,
      PlaneFillIcon,
      ShieldFillIcon,
      SmileFillIcon,
      StarFillIcon,
      SunFillIcon,
      TagFillIcon,
      ThumbsUpFillIcon,
      VideoFillIcon,
      ZapFillIcon,
    ].map((Icon, index) => <Icon key={index} />),
  },
  {
    label: "Emoji",
    direction: "right",
    seconds: 78,
    icons: [
      FaceWithTearsOfJoyEmoji,
      RocketEmoji,
      RedHeartEmoji,
      CatFaceEmoji,
      PizzaEmoji,
      PartyPopperEmoji,
      RainbowEmoji,
      ThumbsUpEmoji,
      FireEmoji,
      AvocadoEmoji,
      RobotEmoji,
      HotBeverageEmoji,
      SmilingFaceWithSunglassesEmoji,
      TropicalFishEmoji,
      TrophyEmoji,
      ArtistPaletteEmoji,
      UnicornEmoji,
      ClappingHandsEmoji,
      SunflowerEmoji,
      FlagBrazilEmoji,
      VideoGameEmoji,
      TechnologistEmoji,
      BullseyeEmoji,
      FoxEmoji,
      StarStruckEmoji,
      BirthdayCakeEmoji,
    ].map((Emoji, index) => <Emoji key={index} />),
  },
]

const TILE =
  "flex size-16 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-foreground shadow-surface-2 [--icon-secondary-opacity:0.32] [&_svg]:size-7"

// One row drifts sideways for ever: the track holds the icons twice and
// slides by half its width, so the loop has no seam. It rests while off
// screen, under the pointer, or when the reader paused the ticker.
function TickerRow({ row, isRunning }: { row: Row; isRunning: boolean }) {
  const trackRef = React.useRef<HTMLDivElement>(null)
  const animationRef = React.useRef<Animation | null>(null)
  const [isInView, setIsInView] = React.useState(false)
  const [isHovered, setIsHovered] = React.useState(false)

  React.useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const frames =
      row.direction === "left"
        ? [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }]
        : [{ transform: "translateX(-50%)" }, { transform: "translateX(0)" }]
    const animation = track.animate(frames, {
      duration: row.seconds * 1000,
      iterations: Infinity,
      easing: "linear",
    })
    animation.pause()
    animationRef.current = animation

    const observer = new IntersectionObserver(([entry]) =>
      setIsInView(Boolean(entry?.isIntersecting))
    )
    observer.observe(track)
    return () => {
      observer.disconnect()
      animation.cancel()
    }
  }, [row.direction, row.seconds])

  React.useEffect(() => {
    const animation = animationRef.current
    if (!animation) return
    if (isRunning && isInView && !isHovered) animation.play()
    else animation.pause()
  }, [isRunning, isInView, isHovered])

  return (
    <div
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)] py-2"
    >
      <div ref={trackRef} className="flex w-max gap-3 pe-3">
        {row.icons.map((icon, index) => (
          <span key={index} className={TILE}>
            {icon}
          </span>
        ))}
        {row.icons.map((icon, index) => (
          <span key={`again-${index}`} className={TILE}>
            {icon}
          </span>
        ))}
      </div>
    </div>
  )
}

export function IconTicker() {
  const { motion } = useSiteSettings()
  const prefersMotion = useMediaQuery("(prefers-reduced-motion: no-preference)")
  const canMove = prefersMotion && motion !== "off"
  const [isPaused, setIsPaused] = React.useState(false)

  return (
    <div className="flex flex-col items-center gap-4">
      <div aria-hidden="true" className="flex w-full flex-col">
        {ROWS.map((row) => (
          <TickerRow
            key={row.label}
            row={row}
            isRunning={canMove && !isPaused}
          />
        ))}
      </div>
      <p className="sr-only">
        Rows of Fabricator Icons: Outline, brand marks, Duotone, files and
        folders, Fill, and Fabricator Emoji.
      </p>
      {canMove ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsPaused(!isPaused)}
        >
          {isPaused ? (
            <PlayIcon data-icon="inline-start" />
          ) : (
            <PauseIcon data-icon="inline-start" />
          )}
          {isPaused ? "Play the icons" : "Pause the icons"}
        </Button>
      ) : null}
    </div>
  )
}
