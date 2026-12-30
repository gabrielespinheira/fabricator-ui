import { getHost } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import type { BrowserPage } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The app's icons, by what they mean.
export const browserIcons = {
  add: (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
    />
  ),
  back: (
    <IconPlaceholder
      lucide="ArrowLeftIcon"
      tabler="IconArrowLeft"
      hugeicons="ArrowLeft02Icon"
      phosphor="ArrowLeftIcon"
      remixicon="RiArrowLeftLine"
    />
  ),
  forward: (
    <IconPlaceholder
      lucide="ArrowRightIcon"
      tabler="IconArrowRight"
      hugeicons="ArrowRight02Icon"
      phosphor="ArrowRightIcon"
      remixicon="RiArrowRightLine"
    />
  ),
  reload: (
    <IconPlaceholder
      lucide="RefreshCwIcon"
      tabler="IconRefresh"
      hugeicons="RefreshIcon"
      phosphor="ArrowsClockwiseIcon"
      remixicon="RiRefreshLine"
    />
  ),
  search: (
    <IconPlaceholder
      lucide="SearchIcon"
      tabler="IconSearch"
      hugeicons="Search01Icon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiSearchLine"
    />
  ),
  close: (
    <IconPlaceholder
      lucide="XIcon"
      tabler="IconX"
      hugeicons="Cancel01Icon"
      phosphor="XIcon"
      remixicon="RiCloseLine"
    />
  ),
  more: (
    <IconPlaceholder
      lucide="EllipsisIcon"
      tabler="IconDots"
      hugeicons="MoreHorizontalIcon"
      phosphor="DotsThreeIcon"
      remixicon="RiMoreLine"
    />
  ),
  tabs: (
    <IconPlaceholder
      lucide="LayersIcon"
      tabler="IconStack2"
      hugeicons="Layers01Icon"
      phosphor="StackIcon"
      remixicon="RiStackLine"
    />
  ),
  beside: (
    <IconPlaceholder
      lucide="SquareSplitHorizontalIcon"
      tabler="IconColumns2"
      hugeicons="LayoutTwoColumnIcon"
      phosphor="SquareSplitHorizontalIcon"
      remixicon="RiLayoutColumnLine"
    />
  ),
  pin: (
    <IconPlaceholder
      lucide="PinIcon"
      tabler="IconPin"
      hugeicons="PinIcon"
      phosphor="PushPinIcon"
      remixicon="RiPushpinLine"
    />
  ),
  keep: (
    <IconPlaceholder
      lucide="BookmarkIcon"
      tabler="IconBookmark"
      hugeicons="BookmarkIcon"
      phosphor="BookmarkIcon"
      remixicon="RiBookmarkLine"
    />
  ),
  rename: (
    <IconPlaceholder
      lucide="PencilIcon"
      tabler="IconPencil"
      hugeicons="PencilEdit02Icon"
      phosphor="PencilSimpleIcon"
      remixicon="RiPencilLine"
    />
  ),
  copy: (
    <IconPlaceholder
      lucide="LinkIcon"
      tabler="IconLink"
      hugeicons="Link01Icon"
      phosphor="LinkIcon"
      remixicon="RiLink"
    />
  ),
  folder: (
    <IconPlaceholder
      lucide="FolderIcon"
      tabler="IconFolder"
      hugeicons="Folder01Icon"
      phosphor="FolderIcon"
      remixicon="RiFolderLine"
    />
  ),
  remove: (
    <IconPlaceholder
      lucide="Trash2Icon"
      tabler="IconTrash"
      hugeicons="Delete02Icon"
      phosphor="TrashIcon"
      remixicon="RiDeleteBinLine"
    />
  ),
  download: (
    <IconPlaceholder
      lucide="DownloadIcon"
      tabler="IconDownload"
      hugeicons="Download01Icon"
      phosphor="DownloadSimpleIcon"
      remixicon="RiDownloadLine"
    />
  ),
  done: (
    <IconPlaceholder
      lucide="CheckIcon"
      tabler="IconCheck"
      hugeicons="Tick02Icon"
      phosphor="CheckIcon"
      remixicon="RiCheckLine"
    />
  ),
  reopen: (
    <IconPlaceholder
      lucide="HistoryIcon"
      tabler="IconHistory"
      hugeicons="WorkHistoryIcon"
      phosphor="ClockCounterClockwiseIcon"
      remixicon="RiHistoryLine"
    />
  ),
  space: (
    <IconPlaceholder
      lucide="PaletteIcon"
      tabler="IconPalette"
      hugeicons="PaintBoardIcon"
      phosphor="PaletteIcon"
      remixicon="RiPaletteLine"
    />
  ),
}

// Pictures for the sample's pages. Yours come from each site.
const PAGE_ICONS: Record<string, React.ReactNode> = {
  mail: (
    <IconPlaceholder
      lucide="MailIcon"
      tabler="IconMail"
      hugeicons="MailIcon"
      phosphor="EnvelopeIcon"
      remixicon="RiMailLine"
    />
  ),
  calendar: (
    <IconPlaceholder
      lucide="CalendarIcon"
      tabler="IconCalendar"
      hugeicons="Calendar03Icon"
      phosphor="CalendarBlankIcon"
      remixicon="RiCalendarLine"
    />
  ),
  chat: (
    <IconPlaceholder
      lucide="MessageCircleIcon"
      tabler="IconMessageCircle"
      hugeicons="BubbleChatIcon"
      phosphor="ChatCircleIcon"
      remixicon="RiChat3Line"
    />
  ),
  chart: (
    <IconPlaceholder
      lucide="ChartColumnIcon"
      tabler="IconChartBar"
      hugeicons="ChartColumnIcon"
      phosphor="ChartBarIcon"
      remixicon="RiBarChartLine"
    />
  ),
  board: (
    <IconPlaceholder
      lucide="LayoutGridIcon"
      tabler="IconLayoutGrid"
      hugeicons="GridIcon"
      phosphor="GridFourIcon"
      remixicon="RiGridLine"
    />
  ),
  pencil: browserIcons.rename,
  film: (
    <IconPlaceholder
      lucide="VideoIcon"
      tabler="IconVideo"
      hugeicons="Video01Icon"
      phosphor="VideoCameraIcon"
      remixicon="RiVidiconLine"
    />
  ),
  page: (
    <IconPlaceholder
      lucide="FileTextIcon"
      tabler="IconFileText"
      hugeicons="File01Icon"
      phosphor="FileTextIcon"
      remixicon="RiFileTextLine"
    />
  ),
  spark: (
    <IconPlaceholder
      lucide="SparklesIcon"
      tabler="IconSparkles"
      hugeicons="SparklesIcon"
      phosphor="SparkleIcon"
      remixicon="RiSparklingLine"
    />
  ),
  people: (
    <IconPlaceholder
      lucide="UsersIcon"
      tabler="IconUsers"
      hugeicons="UserGroupIcon"
      phosphor="UsersIcon"
      remixicon="RiGroupLine"
    />
  ),
  play: (
    <IconPlaceholder
      lucide="PlayIcon"
      tabler="IconPlayerPlay"
      hugeicons="PlayIcon"
      phosphor="PlayIcon"
      remixicon="RiPlayLine"
    />
  ),
  map: (
    <IconPlaceholder
      lucide="MapIcon"
      tabler="IconMap"
      hugeicons="MapsIcon"
      phosphor="MapTrifoldIcon"
      remixicon="RiMapLine"
    />
  ),
  code: (
    <IconPlaceholder
      lucide="CodeIcon"
      tabler="IconCode"
      hugeicons="SourceCodeIcon"
      phosphor="CodeIcon"
      remixicon="RiCodeLine"
    />
  ),
  diagram: (
    <IconPlaceholder
      lucide="NetworkIcon"
      tabler="IconSitemap"
      hugeicons="HierarchyIcon"
      phosphor="TreeStructureIcon"
      remixicon="RiMindMap"
    />
  ),
  flow: (
    <IconPlaceholder
      lucide="WorkflowIcon"
      tabler="IconRoute"
      hugeicons="WorkflowSquare01Icon"
      phosphor="FlowArrowIcon"
      remixicon="RiFlowChart"
    />
  ),
}

/** A page's picture, or the first letter of its site. */
export function PageIcon({ page }: { page: BrowserPage }) {
  if (page.address.startsWith("search:")) return browserIcons.search
  return (
    PAGE_ICONS[page.icon ?? ""] ?? (
      // As wide as an icon, so names line up under each other.
      <span
        aria-hidden
        className="flex size-(--density-icon-20) shrink-0 items-center justify-center"
      >
        <span className="flex size-(--density-icon-16) items-center justify-center rounded-(--radius-mark) bg-foreground/12 text-[0.625rem] font-semibold uppercase">
          {getHost(page.address).slice(0, 1)}
        </span>
      </span>
    )
  )
}
