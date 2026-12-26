import * as React from "react"

import { type SaasApp } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

/** Each app's icon, the same in the sidebar, the search and every link to it. */
export const APP_ICONS: Record<SaasApp, React.ReactElement> = {
  home: (
    <IconPlaceholder
      lucide="HouseIcon"
      tabler="IconHome"
      hugeicons="Home01Icon"
      phosphor="HouseIcon"
      remixicon="RiHomeLine"
    />
  ),
  board: (
    <IconPlaceholder
      lucide="Columns3Icon"
      tabler="IconLayoutColumns"
      hugeicons="LeftToRightListBulletIcon"
      phosphor="ColumnsIcon"
      remixicon="RiLayoutColumnLine"
    />
  ),
  docs: (
    <IconPlaceholder
      lucide="FileTextIcon"
      tabler="IconFileText"
      hugeicons="FileIcon"
      phosphor="FileTextIcon"
      remixicon="RiFileTextLine"
    />
  ),
  files: (
    <IconPlaceholder
      lucide="FileCodeIcon"
      tabler="IconFileCode"
      hugeicons="CodeIcon"
      phosphor="CodeIcon"
      remixicon="RiCodeLine"
    />
  ),
  assets: (
    <IconPlaceholder
      lucide="FolderIcon"
      tabler="IconFolder"
      hugeicons="FolderIcon"
      phosphor="FolderIcon"
      remixicon="RiFolderLine"
    />
  ),
  calendar: (
    <IconPlaceholder
      lucide="CalendarIcon"
      tabler="IconCalendar"
      hugeicons="CalendarIcon"
      phosphor="CalendarBlankIcon"
      remixicon="RiCalendarLine"
    />
  ),
  rooms: (
    <IconPlaceholder
      lucide="Building2Icon"
      tabler="IconBuilding"
      hugeicons="Building03Icon"
      phosphor="BuildingsIcon"
      remixicon="RiBuildingLine"
    />
  ),
  messages: (
    <IconPlaceholder
      lucide="MessageCircleIcon"
      tabler="IconMessageCircle"
      hugeicons="Message01Icon"
      phosphor="ChatCircleIcon"
      remixicon="RiChat1Line"
    />
  ),
  mail: (
    <IconPlaceholder
      lucide="MailIcon"
      tabler="IconMail"
      hugeicons="MailIcon"
      phosphor="EnvelopeIcon"
      remixicon="RiMailLine"
    />
  ),
  support: (
    <IconPlaceholder
      lucide="LifeBuoyIcon"
      tabler="IconLifebuoy"
      hugeicons="ChartRingIcon"
      phosphor="LifebuoyIcon"
      remixicon="RiLifebuoyLine"
    />
  ),
  customers: (
    <IconPlaceholder
      lucide="UsersIcon"
      tabler="IconUsers"
      hugeicons="UserGroupIcon"
      phosphor="UsersIcon"
      remixicon="RiGroupLine"
    />
  ),
  videos: (
    <IconPlaceholder
      lucide="PlayIcon"
      tabler="IconPlayerPlay"
      hugeicons="PlayIcon"
      phosphor="PlayIcon"
      remixicon="RiPlayFill"
    />
  ),
  automations: (
    <IconPlaceholder
      lucide="WorkflowIcon"
      tabler="IconSitemap"
      hugeicons="WorkflowSquare01Icon"
      phosphor="FlowArrowIcon"
      remixicon="RiFlowChart"
    />
  ),
  analytics: (
    <IconPlaceholder
      lucide="ChartLineIcon"
      tabler="IconChartLine"
      hugeicons="Chart03Icon"
      phosphor="ChartLineIcon"
      remixicon="RiLineChartLine"
    />
  ),
}

/** The block's other icons, by what they mean. */
export const saasIcons = {
  active: (
    <IconPlaceholder
      lucide="TimerIcon"
      tabler="IconClock"
      hugeicons="Clock03Icon"
      phosphor="TimerIcon"
      remixicon="RiTimerLine"
    />
  ),
  add: (
    <IconPlaceholder
      lucide="PlusIcon"
      tabler="IconPlus"
      hugeicons="PlusSignIcon"
      phosphor="PlusIcon"
      remixicon="RiAddLine"
    />
  ),
  archive: (
    <IconPlaceholder
      lucide="ArchiveIcon"
      tabler="IconArchive"
      hugeicons="Archive02Icon"
      phosphor="ArchiveIcon"
      remixicon="RiArchiveLine"
    />
  ),
  attach: (
    <IconPlaceholder
      lucide="PaperclipIcon"
      tabler="IconPaperclip"
      hugeicons="Attachment01Icon"
      phosphor="PaperclipIcon"
      remixicon="RiAttachment2"
    />
  ),
  back: (
    <IconPlaceholder
      lucide="ChevronLeftIcon"
      tabler="IconChevronLeft"
      hugeicons="ArrowLeft01Icon"
      phosphor="CaretLeftIcon"
      remixicon="RiArrowLeftSLine"
    />
  ),
  branch: (
    <IconPlaceholder
      lucide="GitBranchIcon"
      tabler="IconGitBranch"
      hugeicons="GitBranchIcon"
      phosphor="GitBranchIcon"
      remixicon="RiGitBranchLine"
    />
  ),
  check: (
    <IconPlaceholder
      lucide="CheckIcon"
      tabler="IconCheck"
      hugeicons="Tick02Icon"
      phosphor="CheckIcon"
      remixicon="RiCheckLine"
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
  comment: (
    <IconPlaceholder
      lucide="MessageSquareIcon"
      tabler="IconMessage"
      hugeicons="MessageIcon"
      phosphor="ChatCircleIcon"
      remixicon="RiChat1Line"
    />
  ),
  compose: (
    <IconPlaceholder
      lucide="SquarePenIcon"
      tabler="IconEdit"
      hugeicons="PencilEdit02Icon"
      phosphor="NotePencilIcon"
      remixicon="RiEditBoxLine"
    />
  ),
  doc: (
    <IconPlaceholder
      lucide="FileTextIcon"
      tabler="IconFileText"
      hugeicons="FileIcon"
      phosphor="FileTextIcon"
      remixicon="RiFileTextLine"
    />
  ),
  done: (
    <IconPlaceholder
      lucide="CircleCheckIcon"
      tabler="IconCircleCheck"
      hugeicons="CheckmarkCircle02Icon"
      phosphor="CheckCircleIcon"
      remixicon="RiCheckboxCircleLine"
    />
  ),
  download: (
    <IconPlaceholder
      lucide="DownloadIcon"
      tabler="IconDownload"
      hugeicons="Download01Icon"
      phosphor="DownloadIcon"
      remixicon="RiDownloadLine"
    />
  ),
  drive: (
    <IconPlaceholder
      lucide="HardDriveIcon"
      tabler="IconServer2"
      hugeicons="HardDriveIcon"
      phosphor="HardDriveIcon"
      remixicon="RiHardDrive2Line"
    />
  ),
  folderAdd: (
    <IconPlaceholder
      lucide="FolderPlusIcon"
      tabler="IconFolderPlus"
      hugeicons="FolderAddIcon"
      phosphor="FolderPlusIcon"
      remixicon="RiFolderAddLine"
    />
  ),
  forward: (
    <IconPlaceholder
      lucide="ChevronRightIcon"
      tabler="IconChevronRight"
      hugeicons="ArrowRight01Icon"
      phosphor="CaretRightIcon"
      remixicon="RiArrowRightSLine"
    />
  ),
  grid: (
    <IconPlaceholder
      lucide="LayoutGridIcon"
      tabler="IconLayoutGrid"
      hugeicons="GridIcon"
      phosphor="GridFourIcon"
      remixicon="RiGridLine"
    />
  ),
  group: (
    <IconPlaceholder
      lucide="UsersIcon"
      tabler="IconUsers"
      hugeicons="UserGroupIcon"
      phosphor="UsersIcon"
      remixicon="RiGroupLine"
    />
  ),
  idle: (
    <IconPlaceholder
      lucide="ClockIcon"
      tabler="IconClock"
      hugeicons="Clock01Icon"
      phosphor="ClockIcon"
      remixicon="RiTimeLine"
    />
  ),
  image: (
    <IconPlaceholder
      lucide="ImageIcon"
      tabler="IconPhoto"
      hugeicons="ImageIcon"
      phosphor="ImageIcon"
      remixicon="RiImageLine"
    />
  ),
  like: (
    <IconPlaceholder
      lucide="ThumbsUpIcon"
      tabler="IconThumbUp"
      hugeicons="ThumbsUpIcon"
      phosphor="ThumbsUpIcon"
      remixicon="RiThumbUpLine"
    />
  ),
  link: (
    <IconPlaceholder
      lucide="LinkIcon"
      tabler="IconLink"
      hugeicons="LinkIcon"
      phosphor="LinkIcon"
      remixicon="RiLinksLine"
    />
  ),
  list: (
    <IconPlaceholder
      lucide="ListIcon"
      tabler="IconListDetails"
      hugeicons="Menu01Icon"
      phosphor="ListIcon"
      remixicon="RiListUnordered"
    />
  ),
  merge: (
    <IconPlaceholder
      lucide="MergeIcon"
      tabler="IconArrowMerge"
      hugeicons="GitMergeIcon"
      phosphor="GitMergeIcon"
      remixicon="RiGitMergeLine"
    />
  ),
  more: (
    <IconPlaceholder
      lucide="EllipsisIcon"
      tabler="IconDots"
      hugeicons="MoreHorizontalCircle01Icon"
      phosphor="DotsThreeIcon"
      remixicon="RiMoreLine"
    />
  ),
  pdf: (
    <IconPlaceholder
      lucide="FileTextIcon"
      tabler="IconFileText"
      hugeicons="FileIcon"
      phosphor="FileTextIcon"
      remixicon="RiFileTextLine"
    />
  ),
  phone: (
    <IconPlaceholder
      lucide="PhoneIcon"
      tabler="IconPhone"
      hugeicons="Call02Icon"
      phosphor="PhoneIcon"
      remixicon="RiPhoneLine"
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
  play: (
    <IconPlaceholder
      lucide="PlayIcon"
      tabler="IconPlayerPlay"
      hugeicons="PlayIcon"
      phosphor="PlayIcon"
      remixicon="RiPlayFill"
    />
  ),
  react: (
    <IconPlaceholder
      lucide="SmileIcon"
      tabler="IconMoodSmile"
      hugeicons="SmileIcon"
      phosphor="SmileyIcon"
      remixicon="RiEmotionLine"
    />
  ),
  read: (
    <IconPlaceholder
      lucide="CheckCheckIcon"
      tabler="IconChecks"
      hugeicons="CheckmarkCircle02Icon"
      phosphor="ChecksIcon"
      remixicon="RiCheckDoubleLine"
    />
  ),
  restore: (
    <IconPlaceholder
      lucide="RotateCcwIcon"
      tabler="IconRotate"
      hugeicons="RotateLeft01Icon"
      phosphor="ArrowCounterClockwiseIcon"
      remixicon="RiArrowGoBackLine"
    />
  ),
  search: (
    <IconPlaceholder
      lucide="SearchIcon"
      tabler="IconSearch"
      hugeicons="SearchIcon"
      phosphor="MagnifyingGlassIcon"
      remixicon="RiSearchLine"
    />
  ),
  settings: (
    <IconPlaceholder
      lucide="SettingsIcon"
      tabler="IconSettings"
      hugeicons="SettingsIcon"
      phosphor="GearIcon"
      remixicon="RiSettingsLine"
    />
  ),
  share: (
    <IconPlaceholder
      lucide="ShareIcon"
      tabler="IconShare2"
      hugeicons="Share03Icon"
      phosphor="ShareIcon"
      remixicon="RiShareLine"
    />
  ),
  sheet: (
    <IconPlaceholder
      lucide="TableIcon"
      tabler="IconTable"
      hugeicons="TableIcon"
      phosphor="TableIcon"
      remixicon="RiTableLine"
    />
  ),
  signOut: (
    <IconPlaceholder
      lucide="LogOutIcon"
      tabler="IconLogout"
      hugeicons="LogoutIcon"
      phosphor="SignOutIcon"
      remixicon="RiLogoutBoxLine"
    />
  ),
  sparkles: (
    <IconPlaceholder
      lucide="SparklesIcon"
      tabler="IconSparkles"
      hugeicons="SparklesIcon"
      phosphor="SparkleIcon"
      remixicon="RiSparklingLine"
    />
  ),
  star: (
    <IconPlaceholder
      lucide="StarIcon"
      tabler="IconStar"
      hugeicons="StarIcon"
      phosphor="StarIcon"
      remixicon="RiStarLine"
    />
  ),
  terminal: (
    <IconPlaceholder
      lucide="TerminalIcon"
      tabler="IconCommand"
      hugeicons="CommandIcon"
      phosphor="CommandIcon"
      remixicon="RiCommandLine"
    />
  ),
  trash: (
    <IconPlaceholder
      lucide="Trash2Icon"
      tabler="IconTrash"
      hugeicons="Delete02Icon"
      phosphor="TrashIcon"
      remixicon="RiDeleteBinLine"
    />
  ),
  upload: (
    <IconPlaceholder
      lucide="UploadIcon"
      tabler="IconUpload"
      hugeicons="Upload01Icon"
      phosphor="UploadIcon"
      remixicon="RiUploadLine"
    />
  ),
  user: (
    <IconPlaceholder
      lucide="UserIcon"
      tabler="IconUser"
      hugeicons="UserIcon"
      phosphor="UserIcon"
      remixicon="RiUserLine"
    />
  ),
  video: (
    <IconPlaceholder
      lucide="VideoIcon"
      tabler="IconVideo"
      hugeicons="Video01Icon"
      phosphor="VideoCameraIcon"
      remixicon="RiVidiconLine"
    />
  ),
  waiting: (
    <IconPlaceholder
      lucide="CircleAlertIcon"
      tabler="IconExclamationCircle"
      hugeicons="AlertCircleIcon"
      phosphor="WarningCircleIcon"
      remixicon="RiErrorWarningLine"
    />
  ),
  zip: (
    <IconPlaceholder
      lucide="ArchiveIcon"
      tabler="IconArchive"
      hugeicons="Archive02Icon"
      phosphor="ArchiveIcon"
      remixicon="RiArchiveLine"
    />
  ),
}
