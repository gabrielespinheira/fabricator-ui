import * as React from "react"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookmarkIcon,
  CalendarIcon,
  ChartColumnIcon,
  CheckIcon,
  CodeIcon,
  DownloadIcon,
  EllipsisIcon,
  FileTextIcon,
  FolderIcon,
  HistoryIcon,
  LayersIcon,
  LayoutGridIcon,
  LinkIcon,
  MailIcon,
  MapIcon,
  MessageCircleIcon,
  NetworkIcon,
  PaletteIcon,
  PencilIcon,
  PinIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  SquareSplitHorizontalIcon,
  Trash2Icon,
  UsersIcon,
  VideoIcon,
  WorkflowIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { getHost } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-address-model"
import type { BrowserPage } from "@/registry/bases/__base__/blocks/browser-01/lib/browser-model"
import { Text } from "@/registry/native/ui/text"

// The app's icons, by what they mean.
export const browserIcons = {
  add: <PlusIcon />,
  back: <ArrowLeftIcon />,
  forward: <ArrowRightIcon />,
  reload: <RefreshCwIcon />,
  search: <SearchIcon />,
  close: <XIcon />,
  more: <EllipsisIcon />,
  tabs: <LayersIcon />,
  beside: <SquareSplitHorizontalIcon />,
  pin: <PinIcon />,
  keep: <BookmarkIcon />,
  rename: <PencilIcon />,
  copy: <LinkIcon />,
  folder: <FolderIcon />,
  remove: <Trash2Icon />,
  download: <DownloadIcon />,
  done: <CheckIcon />,
  reopen: <HistoryIcon />,
  space: <PaletteIcon />,
}

const PAGE_ICONS: Record<string, React.ReactElement> = {
  mail: <MailIcon />,
  calendar: <CalendarIcon />,
  chat: <MessageCircleIcon />,
  chart: <ChartColumnIcon />,
  board: <LayoutGridIcon />,
  pencil: <PencilIcon />,
  film: <VideoIcon />,
  page: <FileTextIcon />,
  spark: <SparklesIcon />,
  people: <UsersIcon />,
  play: <PlayIcon />,
  map: <MapIcon />,
  code: <CodeIcon />,
  diagram: <NetworkIcon />,
  flow: <WorkflowIcon />,
}

/** The picture of a page's site: the one it has, or its first letter. */
export const getPageIcon = (page: BrowserPage) =>
  page.address.startsWith("search:")
    ? browserIcons.search
    : (PAGE_ICONS[page.icon ?? ""] ?? (
        // As wide as an icon, so names line up under each other.
        <View
          aria-hidden
          className="size-(--density-icon-20) shrink-0 items-center justify-center"
        >
          <View className="size-(--density-icon-16) items-center justify-center rounded-(--radius-mark) bg-foreground/12">
            <Text
              allowFontScaling={false}
              className="text-[10px] leading-[12px] font-semibold"
            >
              {getHost(page.address).slice(0, 1).toLocaleUpperCase()}
            </Text>
          </View>
        </View>
      ))
