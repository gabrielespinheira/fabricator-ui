"use client"

import * as React from "react"
import { useTheme } from "next-themes"

import {
  ArchiveIcon,
  ArrowRightIcon,
  BadgeCheckIcon,
  BoldIcon,
  BookmarkIcon,
  ChevronRightIcon,
  CircleCheckIcon,
  CopyIcon,
  FolderIcon,
  GitBranchIcon,
  HouseIcon,
  InboxIcon,
  InfoIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  MessageCircleIcon,
  PencilIcon,
  PhoneIcon,
  PlusIcon,
  SearchIcon,
  TimerIcon,
  Trash2Icon,
  TrashIcon,
  UnderlineIcon,
  UserIcon,
  XIcon,
} from "@/lib/site-icons"
import { AGENT_STATUSES } from "@/styles/base-fabricator/lib/agent-status-model"
import { COLOR_FORMATS } from "@/styles/base-fabricator/lib/color-model"
import { SPINNER_VALUES } from "@/styles/base-fabricator/lib/spinner-model"
import { TEXT_MOTION_LAYERS } from "@/styles/base-fabricator/lib/text-motion-model"
import {
  THEME_TOGGLE_STARTS,
  THEME_TOGGLE_TRANSITIONS,
  type ThemeToggleTheme,
} from "@/styles/base-fabricator/lib/theme-toggle-model"
import * as accordion from "@/styles/base-fabricator/ui/accordion"
import * as alert from "@/styles/base-fabricator/ui/alert"
import * as alertDialog from "@/styles/base-fabricator/ui/alert-dialog"
import * as areaChart from "@/styles/base-fabricator/ui/area-chart"
import * as aspectRatio from "@/styles/base-fabricator/ui/aspect-ratio"
import * as attachment from "@/styles/base-fabricator/ui/attachment"
import * as avatar from "@/styles/base-fabricator/ui/avatar"
import * as badge from "@/styles/base-fabricator/ui/badge"
import * as barChart from "@/styles/base-fabricator/ui/bar-chart"
import * as bottomNav from "@/styles/base-fabricator/ui/bottom-nav"
import * as button from "@/styles/base-fabricator/ui/button"
import * as buttonGroup from "@/styles/base-fabricator/ui/button-group"
import * as calendar from "@/styles/base-fabricator/ui/calendar"
import * as card from "@/styles/base-fabricator/ui/card"
import * as carousel from "@/styles/base-fabricator/ui/carousel"
import * as chatInput from "@/styles/base-fabricator/ui/chat-input"
import * as checkbox from "@/styles/base-fabricator/ui/checkbox"
import * as codeEditor from "@/styles/base-fabricator/ui/code-editor"
import * as collapsible from "@/styles/base-fabricator/ui/collapsible"
import * as colorPicker from "@/styles/base-fabricator/ui/color-picker"
import * as combobox from "@/styles/base-fabricator/ui/combobox"
import * as command from "@/styles/base-fabricator/ui/command"
import * as contextWindow from "@/styles/base-fabricator/ui/context-window"
import * as datePicker from "@/styles/base-fabricator/ui/date-picker"
import * as delta from "@/styles/base-fabricator/ui/delta"
import * as device from "@/styles/base-fabricator/ui/device"
import * as dialog from "@/styles/base-fabricator/ui/dialog"
import * as donutChart from "@/styles/base-fabricator/ui/donut-chart"
import * as drawer from "@/styles/base-fabricator/ui/drawer"
import * as dropdownMenu from "@/styles/base-fabricator/ui/dropdown-menu"
import * as editor from "@/styles/base-fabricator/ui/editor"
import * as empty from "@/styles/base-fabricator/ui/empty"
import * as field from "@/styles/base-fabricator/ui/field"
import * as fileDiff from "@/styles/base-fabricator/ui/file-diff"
import * as fileUpload from "@/styles/base-fabricator/ui/file-upload"
import * as folder from "@/styles/base-fabricator/ui/folder"
import * as funnelChart from "@/styles/base-fabricator/ui/funnel-chart"
import * as holdButton from "@/styles/base-fabricator/ui/hold-button"
import * as hoverCard from "@/styles/base-fabricator/ui/hover-card"
import * as imageCompare from "@/styles/base-fabricator/ui/image-compare"
import * as imageGeneration from "@/styles/base-fabricator/ui/image-generation"
import * as input from "@/styles/base-fabricator/ui/input"
import * as inputGroup from "@/styles/base-fabricator/ui/input-group"
import * as inputOtp from "@/styles/base-fabricator/ui/input-otp"
import * as instrumentDial from "@/styles/base-fabricator/ui/instrument-dial"
import * as item from "@/styles/base-fabricator/ui/item"
import * as label from "@/styles/base-fabricator/ui/label"
import * as lineChart from "@/styles/base-fabricator/ui/line-chart"
import * as markdown from "@/styles/base-fabricator/ui/markdown"
import * as marker from "@/styles/base-fabricator/ui/marker"
import * as message from "@/styles/base-fabricator/ui/message"
import * as morphIsland from "@/styles/base-fabricator/ui/morph-island"
import * as multiSelect from "@/styles/base-fabricator/ui/multi-select"
import * as pagination from "@/styles/base-fabricator/ui/pagination"
import * as particleChart from "@/styles/base-fabricator/ui/particle-chart"
import * as passwordStrength from "@/styles/base-fabricator/ui/password-strength"
import * as pieChart from "@/styles/base-fabricator/ui/pie-chart"
import * as popover from "@/styles/base-fabricator/ui/popover"
import * as progress from "@/styles/base-fabricator/ui/progress"
import * as radialChart from "@/styles/base-fabricator/ui/radial-chart"
import * as radioGroup from "@/styles/base-fabricator/ui/radio-group"
import * as rating from "@/styles/base-fabricator/ui/rating"
import * as reasoning from "@/styles/base-fabricator/ui/reasoning"
import * as resizable from "@/styles/base-fabricator/ui/resizable"
import * as scrollArea from "@/styles/base-fabricator/ui/scroll-area"
import * as segmentedMeter from "@/styles/base-fabricator/ui/segmented-meter"
import * as select from "@/styles/base-fabricator/ui/select"
import * as separator from "@/styles/base-fabricator/ui/separator"
import * as sheet from "@/styles/base-fabricator/ui/sheet"
import * as signalMap from "@/styles/base-fabricator/ui/signal-map"
import * as slideToConfirm from "@/styles/base-fabricator/ui/slide-to-confirm"
import * as slider from "@/styles/base-fabricator/ui/slider"
import * as spinner from "@/styles/base-fabricator/ui/spinner"
import * as stepper from "@/styles/base-fabricator/ui/stepper"
import * as switchModule from "@/styles/base-fabricator/ui/switch"
import * as syntaxHighlight from "@/styles/base-fabricator/ui/syntax-highlight"
import * as table from "@/styles/base-fabricator/ui/table"
import * as tabs from "@/styles/base-fabricator/ui/tabs"
import * as text from "@/styles/base-fabricator/ui/text"
import * as textMotion from "@/styles/base-fabricator/ui/text-motion"
import * as textarea from "@/styles/base-fabricator/ui/textarea"
import * as themeToggle from "@/styles/base-fabricator/ui/theme-toggle"
import * as timeInput from "@/styles/base-fabricator/ui/time-input"
import * as toast from "@/styles/base-fabricator/ui/toast"
import * as todoList from "@/styles/base-fabricator/ui/todo-list"
import * as toggle from "@/styles/base-fabricator/ui/toggle"
import * as toggleGroup from "@/styles/base-fabricator/ui/toggle-group"
import * as toolApproval from "@/styles/base-fabricator/ui/tool-approval"
import * as toolCall from "@/styles/base-fabricator/ui/tool-call"
import * as toolbar from "@/styles/base-fabricator/ui/toolbar"
import * as tooltip from "@/styles/base-fabricator/ui/tooltip"

import { type ExportNames, indexExports, withCode, writeJsx } from "../_lib/jsx"
import {
  definePlayground,
  type Distribution,
  formatExample,
  getExampleFunctionName,
  type Playground,
  type PlaygroundValues,
  sortImports,
} from "../_lib/playground"

// The components whose props the dialog lets people change. Each renders
// its example from the values; the example element is also its code
// (`writeJsx`), so what the preview shows is what a reader copies. Write each
// example as a reader would: literal values, no preview-only wrappers (those
// go in `stage`). The keys of the modules below are the components' item
// names, which are their package subpaths.

const { Accordion, AccordionContent, AccordionItem, AccordionTrigger } =
  accordion
const { Alert, AlertDescription, AlertTitle } = alert
const { AreaChart } = areaChart
const { AspectRatio } = aspectRatio
const { Attachment } = attachment
const { BarChart } = barChart
const { BottomNav, BottomNavItem } = bottomNav
const {
  Carousel,
  CarouselContent,
  CarouselDots,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} = carousel
const {
  ChatInput,
  ChatInputActions,
  ChatInputButton,
  ChatInputFooter,
  ChatInputSubmit,
  ChatInputTextarea,
  ChatInputTools,
} = chatInput
const { CodeEditor, CodeEditorContent, CodeEditorFind, CodeEditorStatus } =
  codeEditor
const { ColorPicker } = colorPicker
const { ContextWindow } = contextWindow
const { DatePicker } = datePicker
const { Device } = device
const { DonutChart } = donutChart
const {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} = drawer
const { Editor, EditorContent, EditorFooter, EditorToolbar, EditorWordCount } =
  editor
const { FileDiff } = fileDiff
const { FileUpload } = fileUpload
const {
  Folder,
  FolderDescription,
  FolderFile,
  FolderFiles,
  FolderPreview,
  FolderTitle,
} = folder
const { FunnelChart } = funnelChart
const { ImageCompare } = imageCompare
const { ImageGeneration, ImageGenerationMedia, ImageGenerationStatus } =
  imageGeneration
const { InstrumentDial } = instrumentDial
const { LineChart } = lineChart
const { Markdown } = markdown
const { MorphIsland, MorphIslandContent } = morphIsland
const {
  MultiSelect,
  MultiSelectContent,
  MultiSelectEmpty,
  MultiSelectInput,
  MultiSelectItem,
  MultiSelectList,
  MultiSelectTrigger,
  MultiSelectValue,
} = multiSelect
const {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} = pagination
const { ParticleChart } = particleChart
const { PasswordStrength } = passwordStrength
const { PieChart } = pieChart
const { RadialChart } = radialChart
const { Reasoning, ReasoningContent, ReasoningTrigger } = reasoning
const { ResizableHandle, ResizablePanel, ResizablePanelGroup } = resizable
const { Scroll } = scrollArea
const { SegmentedMeter } = segmentedMeter
const { SignalMap } = signalMap
const { SlideToConfirm } = slideToConfirm
const {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperTitle,
} = stepper
const {
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightTitle,
} = syntaxHighlight
const { ThemeToggle } = themeToggle
const { TimeInput } = timeInput
const { TodoList } = todoList
const {
  ToolApproval,
  ToolApprovalCode,
  ToolApprovalDescription,
  ToolApprovalDetails,
  ToolApprovalParameter,
} = toolApproval
const { ToolCall } = toolCall
const {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} = alertDialog
const { Avatar } = avatar
const { Badge } = badge
const { Button } = button
const { ButtonGroup } = buttonGroup
const { Calendar } = calendar
const {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} = card
const { Checkbox } = checkbox
const { Collapsible, CollapsibleContent, CollapsibleTrigger } = collapsible
const {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} = combobox
const {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} = command
const { Delta } = delta
const {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} = dialog
const {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} = dropdownMenu
const {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} = empty
const { Field, FieldContent, FieldDescription, FieldLabel } = field
const { HoldButton } = holdButton
const { HoverCard, HoverCardContent, HoverCardTrigger } = hoverCard
const { Input } = input
const { InputGroup, InputGroupAddon, InputGroupInput } = inputGroup
const { InputOTP, InputOTPGroup, InputOTPSeparator, InputOTPSlot } = inputOtp
const {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} = item
const { Label } = label
const { Marker, MarkerContent, MarkerIcon } = marker
const { Message, MessageBubble, MessageBubbleContent, MessageContent } = message
const {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} = popover
const { Progress } = progress
const { RadioGroup, RadioGroupItem } = radioGroup
const { Rating } = rating
const {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} = select
const { Separator } = separator
const {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} = sheet
const { Slider } = slider
const { Spinner } = spinner
const { Switch } = switchModule
const { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } = table
const { Tabs, TabsList, TabsTrigger } = tabs
const { Text } = text
const { TextMotion } = textMotion
const { Textarea } = textarea
const { Toggle } = toggle
const { ToggleGroup, ToggleGroupItem } = toggleGroup
const {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} = toolbar
const { Tooltip, TooltipContent, TooltipTrigger } = tooltip

const ICONS = "@fabricator-ui/icons"

/** Every component a playground renders, by the name a reader imports. */
export const PLAYGROUND_EXPORTS: ExportNames = indexExports({
  [ICONS]: {
    ArchiveIcon,
    ArrowRightIcon,
    BadgeCheckIcon,
    BoldIcon,
    BookmarkIcon,
    ChevronRightIcon,
    CircleCheckIcon,
    CopyIcon,
    FolderIcon,
    GitBranchIcon,
    HouseIcon,
    InboxIcon,
    InfoIcon,
    ItalicIcon,
    LinkIcon,
    ListIcon,
    MessageCircleIcon,
    PencilIcon,
    PhoneIcon,
    PlusIcon,
    SearchIcon,
    TimerIcon,
    Trash2Icon,
    TrashIcon,
    UnderlineIcon,
    UserIcon,
    XIcon,
  },
  accordion,
  alert,
  "alert-dialog": alertDialog,
  "area-chart": areaChart,
  "aspect-ratio": aspectRatio,
  attachment,
  avatar,
  badge,
  "bar-chart": barChart,
  "bottom-nav": bottomNav,
  button,
  "button-group": buttonGroup,
  calendar,
  card,
  carousel,
  "chat-input": chatInput,
  checkbox,
  "code-editor": codeEditor,
  collapsible,
  "color-picker": colorPicker,
  combobox,
  command,
  "context-window": contextWindow,
  "date-picker": datePicker,
  delta,
  device,
  dialog,
  "donut-chart": donutChart,
  drawer,
  "dropdown-menu": dropdownMenu,
  editor,
  empty,
  field,
  "file-diff": fileDiff,
  "file-upload": fileUpload,
  folder,
  "funnel-chart": funnelChart,
  "hold-button": holdButton,
  "hover-card": hoverCard,
  "image-compare": imageCompare,
  "image-generation": imageGeneration,
  input,
  "input-group": inputGroup,
  "input-otp": inputOtp,
  "instrument-dial": instrumentDial,
  item,
  label,
  "line-chart": lineChart,
  markdown,
  marker,
  message,
  "morph-island": morphIsland,
  "multi-select": multiSelect,
  pagination,
  "particle-chart": particleChart,
  "password-strength": passwordStrength,
  "pie-chart": pieChart,
  popover,
  progress,
  "radial-chart": radialChart,
  "radio-group": radioGroup,
  rating,
  reasoning,
  resizable,
  "scroll-area": scrollArea,
  "segmented-meter": segmentedMeter,
  select,
  separator,
  sheet,
  "signal-map": signalMap,
  "slide-to-confirm": slideToConfirm,
  slider,
  spinner,
  stepper,
  switch: switchModule,
  "syntax-highlight": syntaxHighlight,
  table,
  tabs,
  text,
  "text-motion": textMotion,
  textarea,
  "theme-toggle": themeToggle,
  "time-input": timeInput,
  toast,
  "todo-list": todoList,
  toggle,
  "toggle-group": toggleGroup,
  "tool-approval": toolApproval,
  "tool-call": toolCall,
  toolbar,
  tooltip,
})

/**
 * Names a playground uses that aren't components, such as the `toast`
 * manager, imported beside the components in its code.
 */
export const PLAYGROUND_USES: Record<string, Record<string, string[]>> = {
  toast: { toast: ["toast"] },
}

/**
 * State an example reads before its JSX, such as the app's theme: the lines
 * its function runs, and the packages they import from. The example names
 * the state with `variable`; its stage passes the preview the real value.
 */
const PLAYGROUND_HOOKS: Record<string, { imports: string[]; lines: string[] }> =
  {
    "code-editor": {
      imports: ['import * as React from "react"'],
      lines: ['const [code, setCode] = React.useState("")'],
    },
    "theme-toggle": {
      imports: ['import { useTheme } from "next-themes"'],
      lines: [
        "const { resolvedTheme, setTheme } = useTheme()",
        "const theme =",
        '  resolvedTheme === "dark" || resolvedTheme === "light"',
        "    ? resolvedTheme",
        "    : undefined",
      ],
    },
  }

/** A value the example's hooks declare, written in code by its name. */
function variable<Value>(name: string): Value {
  return withCode(name, () => undefined) as unknown as Value
}

// Shared controls. Each select lists every value the prop takes; the
// playgrounds test checks them against the component's source.

const SIZES = ["sm", "default", "lg"] as const
const SIDES = ["top", "right", "bottom", "left"] as const
const ALIGNS = ["start", "center", "end"] as const
const ORIENTATIONS = ["horizontal", "vertical"] as const

const disabled = {
  type: "boolean",
  name: "disabled",
  label: "Disabled",
  defaultValue: false,
} as const

const size = <const Options extends readonly string[]>(
  options: Options,
  defaultValue: Options[number] = "default"
) =>
  ({
    type: "select",
    name: "size",
    label: "Size",
    options,
    defaultValue,
  }) as const

const orientation = {
  type: "select",
  name: "orientation",
  label: "Orientation",
  options: ORIENTATIONS,
  defaultValue: "horizontal",
} as const

const side = (defaultValue: (typeof SIDES)[number]) =>
  ({
    type: "select",
    name: "side",
    label: "Side",
    options: SIDES,
    defaultValue,
  }) as const

const align = (defaultValue: (typeof ALIGNS)[number]) =>
  ({
    type: "select",
    name: "align",
    label: "Align",
    options: ALIGNS,
    defaultValue,
  }) as const

const BUTTON_VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const

/** Button's icon-only size for each text size. */
const ICON_SIZES = {
  xs: "icon-xs",
  sm: "icon-sm",
  default: "icon",
  lg: "icon-lg",
} as const

const ALERT_VARIANTS = [
  "default",
  "info",
  "success",
  "warning",
  "error",
  "destructive",
] as const

const STATUS_VARIANTS = [
  "default",
  "primary",
  "info",
  "success",
  "warning",
  "error",
] as const

const AVATAR_SRC = "https://github.com/gabrielespinheira.png"

const FRAMEWORKS = ["Next.js", "Vite", "Remix", "Astro", "TanStack Start"]

const PEOPLE = [
  { name: "Ada Park", role: "Design", status: "Active" },
  { name: "Leo Hart", role: "Engineering", status: "Active" },
  { name: "Mia Chen", role: "Research", status: "Away" },
]

// The hold button's preview says when the hold completes. Its example calls
// the reader's own handler, so the preview listens beside it.
const holdEvents = new EventTarget()

function HoldResult({ children }: { children: React.ReactNode }) {
  const [isDone, setIsDone] = React.useState(false)
  React.useEffect(() => {
    const onDone = () => setIsDone(true)
    holdEvents.addEventListener("done", onDone)
    return () => holdEvents.removeEventListener("done", onDone)
  }, [])
  return (
    <div className="flex flex-col items-center gap-3">
      {children}
      <p className="text-[13px] text-muted-foreground" aria-live="polite">
        {isDone ? "Project deleted" : "Press and hold"}
      </p>
    </div>
  )
}

// The theme toggle's example reads the app's theme from a hook; the preview
// hands it the site's.
function ThemeToggleStage({ example }: { example: React.ReactElement }) {
  const { resolvedTheme, setTheme } = useTheme()
  const theme: ThemeToggleTheme | undefined =
    resolvedTheme === "dark" || resolvedTheme === "light"
      ? resolvedTheme
      : undefined
  return React.cloneElement(
    example as React.ReactElement<React.ComponentProps<typeof ThemeToggle>>,
    { theme, onThemeChange: setTheme }
  )
}

const LANDSCAPE_SRC =
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=800&q=80&auto=format&fit=crop"

const FOLDER_COLORS = [
  "neutral",
  "primary",
  "blue",
  "teal",
  "green",
  "yellow",
  "orange",
  "red",
  "pink",
  "purple",
] as const

const SETUP_STEPS = [
  { title: "Account", description: "Your name and email" },
  { title: "Workspace", description: "Name and address" },
  { title: "Invite", description: "Bring your team" },
  { title: "Review", description: "Create the workspace" },
]

const RELEASES = [
  "v2.4.0",
  "v2.3.2",
  "v2.3.1",
  "v2.3.0",
  "v2.2.0",
  "v2.1.1",
  "v2.1.0",
  "v2.0.0",
  "v1.9.0",
  "v1.8.2",
  "v1.8.1",
  "v1.8.0",
]

const LANGUAGES = ["TypeScript", "Rust", "Go", "Python", "Swift", "Kotlin"]

const SWATCHES = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"]

const SAVE_BUTTON_CODE = `import { Button } from "@fab-js/react/button"

export function SaveButton({ onSave }: { onSave: () => void }) {
  return <Button onClick={onSave}>Save changes</Button>
}`

const LAUNCH_NOTES = `# Launch notes

Ship the **new pricing page** on Monday. The copy is final:

> "Pay for the seats you use, nothing else."

- Update the plan cards
- Turn on the annual toggle`

const SYNC_CODE = `import { createHash } from "node:crypto"
import type { Invoice, Ledger } from "./types"

const PAGE_SIZE = 200

/** Copies new and changed invoices to the ledger, a page at a time. */
export async function syncInvoices(account: string, ledger: Ledger) {
  let cursor: string | null = null
  let written = 0

  do {
    const page = await fetchInvoices(account, { cursor, limit: PAGE_SIZE })
    for (const invoice of page.items) {
      const hash = getHash(invoice)
      if (await ledger.has(invoice.id, hash)) continue
      await ledger.write({ id: invoice.id, hash, total: invoice.total / 100, currency: invoice.currency ?? "eur" })
      written += 1
    }
    cursor = page.next
  } while (cursor)

  return written
}

function getHash({ lines }: Invoice) {
  const rows = lines.map((line) => [line.sku, line.quantity, line.price])
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex")
}
`

/** The file before its last edits, for the marks beside its lines. */
const SYNC_CODE_SAVED = SYNC_CODE.replace(
  "const PAGE_SIZE = 200",
  "const PAGE_SIZE = 500"
)
  .replace("      written += 1\n", "")
  .replace("  return written\n", "  return ledger.count()\n")

const RUNNER_PATCH = `--- a/src/agents/runner.ts
+++ b/src/agents/runner.ts
@@ -14,6 +14,8 @@ export async function run(task: Task) {
   const tool = tools.get(task.tool)
   if (!tool) throw new UnknownToolError(task.tool)
-  return tool.call(task.input)
+  const signal = AbortSignal.timeout(task.timeoutMs)
+  log.info("Running", task.tool)
+  return tool.call(task.input, { signal })
 }`

const PLAN = [
  {
    content: "Read the upload handler",
    activeForm: "Reading the upload handler",
  },
  { content: "Add a size limit", activeForm: "Adding a size limit" },
  { content: "Write the tests", activeForm: "Writing the tests" },
  { content: "Update the changelog", activeForm: "Updating the changelog" },
]

const TOOL_CALL_KINDS = [
  "terminal",
  "request",
  "read",
  "edit",
  "search",
  "web",
  "agent",
  "mcp",
  "thinking",
  "custom",
] as const

/** The test run's title for each status. */
const TEST_RUN_TITLES: Record<(typeof AGENT_STATUSES)[number], string> = {
  pending: "Waiting to run the accessibility tests",
  running: "Running the accessibility tests",
  success: "Ran the accessibility tests",
  warning: "Ran the accessibility tests with warnings",
  error: "Accessibility tests failed",
  cancelled: "Stopped the accessibility tests",
  skipped: "Skipped the accessibility tests",
}

const REVENUE = [
  { month: "Jan", thisYear: 36400, lastYear: 36500 },
  { month: "Feb", thisYear: 43000, lastYear: 35800 },
  { month: "Mar", thisYear: 43900, lastYear: 36300 },
  { month: "Apr", thisYear: 49100, lastYear: 39900 },
  { month: "May", thisYear: 52200, lastYear: 43300 },
  { month: "Jun", thisYear: 58700, lastYear: 40900 },
]

const REVENUE_CONFIG = {
  thisYear: { label: "This year" },
  lastYear: { label: "Last year" },
}

const VISITORS = [
  { month: "Jan", desktop: 186, mobile: 80 },
  { month: "Feb", desktop: 305, mobile: 200 },
  { month: "Mar", desktop: 237, mobile: 120 },
  { month: "Apr", desktop: 173, mobile: 190 },
  { month: "May", desktop: 209, mobile: 130 },
  { month: "Jun", desktop: 214, mobile: 140 },
]

const VISITORS_CONFIG = {
  desktop: { label: "Desktop" },
  mobile: { label: "Mobile" },
}

const TRAFFIC = [
  { name: "Search", value: 482 },
  { name: "Social", value: 316 },
  { name: "Direct", value: 224 },
  { name: "Email", value: 129 },
]

const GOALS = [
  { goal: "Revenue", value: 412000, target: 500000 },
  { goal: "New customers", value: 284, target: 320 },
  { goal: "Renewals", value: 168, target: 180 },
]

const SIGN_UPS = [
  { stage: "Visited site", people: 12400 },
  { stage: "Signed up", people: 7310 },
  { stage: "Created a project", people: 4870 },
  { stage: "First payment", people: 1190 },
]

const CHANNELS = [
  { channel: "Search", visits: 48.2 },
  { channel: "Social", visits: 31.6 },
  { channel: "Direct", visits: 22.4 },
  { channel: "Email", visits: 12.9 },
]

const SERVICE_HEALTH = [
  { name: "Uptime", value: 99.2, min: 90, max: 100 },
  { name: "Latency", value: 182, min: 0, max: 400 },
]

const EDGE_POINTS = [
  { id: "lis", label: "Lisbon", lat: 38.72, lng: -9.14, value: 18 },
  { id: "nyc", label: "New York", lat: 40.71, lng: -74.01, value: 74 },
  { id: "gru", label: "São Paulo", lat: -23.55, lng: -46.63, value: 182 },
  { id: "bom", label: "Mumbai", lat: 19.08, lng: 72.88, value: 121 },
  { id: "tyo", label: "Tokyo", lat: 35.68, lng: 139.69, value: 228 },
]

export const PLAYGROUNDS: Record<string, Playground> = {
  // Basics

  button: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: BUTTON_VARIANTS,
        defaultValue: "default",
      },
      size(["xs", "sm", "default", "lg"]),
      {
        type: "select",
        name: "icon",
        label: "Icon",
        options: ["none", "start", "end", "only"],
        defaultValue: "none",
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => {
      if (values.icon === "only") {
        return (
          <Button
            variant={props.variant}
            size={ICON_SIZES[values.size]}
            loading={props.loading}
            disabled={props.disabled}
            aria-label="Add"
          >
            <PlusIcon />
          </Button>
        )
      }
      return (
        <Button
          variant={props.variant}
          size={props.size}
          loading={props.loading}
          disabled={props.disabled}
        >
          {values.icon === "start" ? (
            <PlusIcon data-icon="inline-start" />
          ) : null}
          {values.icon === "start" ? "New project" : "Continue"}
          {values.icon === "end" ? (
            <ArrowRightIcon data-icon="inline-end" />
          ) : null}
        </Button>
      )
    },
  }),

  badge: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: [
          "default",
          "secondary",
          "outline",
          "ghost",
          "info",
          "success",
          "warning",
          "error",
          "destructive",
          "link",
        ],
        defaultValue: "default",
      },
      {
        type: "boolean",
        name: "icon",
        label: "Icon",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Badge variant={props.variant}>
        {values.icon ? <BadgeCheckIcon data-icon="inline-start" /> : null}
        Verified
      </Badge>
    ),
  }),

  avatar: definePlayground({
    controls: [
      size(SIZES),
      {
        type: "select",
        name: "shape",
        label: "Shape",
        options: ["circle", "square"],
        defaultValue: "circle",
      },
      {
        type: "boolean",
        name: "image",
        label: "Image",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "tooltip",
        label: "Tooltip",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Avatar
        src={values.image ? AVATAR_SRC : undefined}
        alt="Gabriel Espinheira"
        size={props.size}
        shape={props.shape}
        tooltip={props.tooltip}
      />
    ),
  }),

  checkbox: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "defaultChecked",
        label: "Checked",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "indeterminate",
        label: "Indeterminate",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <Field orientation="horizontal" className="w-fit">
        <Checkbox
          key={String(values.defaultChecked)}
          id="terms"
          defaultChecked={props.defaultChecked}
          indeterminate={props.indeterminate}
          disabled={props.disabled}
        />
        <FieldLabel htmlFor="terms">Accept terms and conditions</FieldLabel>
      </Field>
    ),
  }),

  "dropdown-menu": definePlayground({
    controls: [side("bottom"), align("start")],
    render: (props) => (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          Options
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={props.side}
          align={props.align}
          className="w-48"
        >
          <DropdownMenuGroup>
            <DropdownMenuItem>
              <PencilIcon />
              Rename
              <DropdownMenuShortcut>⌘R</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <CopyIcon />
              Duplicate
              <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <ArchiveIcon />
              Archive
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive">
            <Trash2Icon />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),

  progress: definePlayground({
    controls: [
      {
        type: "number",
        name: "value",
        label: "Value",
        min: 0,
        max: 100,
        step: 1,
        defaultValue: 66,
        unit: "%",
        isAlwaysWritten: true,
      },
    ],
    render: (_props, values) => (
      <Progress
        value={values.value}
        aria-label="Upload"
        className="w-full max-w-xs"
      />
    ),
  }),

  separator: definePlayground({
    controls: [orientation],
    render: (props, values) =>
      values.orientation === "vertical" ? (
        <div className="flex h-5 items-center gap-4 text-sm">
          <span>Blog</span>
          <Separator orientation="vertical" />
          <span>Docs</span>
          <Separator orientation="vertical" />
          <span>Source</span>
        </div>
      ) : (
        <div className="flex w-full max-w-xs flex-col gap-4 text-sm">
          <span>Fabricator UI</span>
          <Separator orientation={props.orientation} />
          <span className="text-muted-foreground">
            Components for web and native.
          </span>
        </div>
      ),
  }),

  spinner: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: SPINNER_VALUES,
        defaultValue: "orbit",
        isAlwaysWritten: true,
      },
      {
        type: "number",
        name: "speed",
        label: "Speed",
        min: 0.25,
        max: 3,
        step: 0.25,
        defaultValue: 1,
        unit: "×",
      },
      {
        type: "boolean",
        name: "animated",
        label: "Animated",
        defaultValue: true,
      },
    ],
    render: (props) => (
      <Spinner
        variant={props.variant}
        speed={props.speed}
        animated={props.animated}
        aria-label="Loading"
        className="size-10"
      />
    ),
  }),

  table: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "lined"],
        defaultValue: "default",
      },
    ],
    render: (props) => (
      <Table variant={props.variant}>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {PEOPLE.map((person) => (
            <TableRow key={person.name}>
              <TableCell>{person.name}</TableCell>
              <TableCell>{person.role}</TableCell>
              <TableCell>{person.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ),
    // The table fills its container, so the stage gives it a reader's width.
    stage: (example) => <div className="w-full max-w-md">{example}</div>,
  }),

  tabs: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "subtle"],
        defaultValue: "default",
      },
      orientation,
    ],
    render: (props) => (
      <Tabs defaultValue="overview" orientation={props.orientation}>
        <TabsList variant={props.variant}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>
      </Tabs>
    ),
  }),

  text: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["h1", "h2", "h3", "h4", "h5", "h6", "lg", "base", "sm", "xs"],
        defaultValue: "h3",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "tone",
        label: "Tone",
        options: [
          "default",
          "muted",
          "inherit",
          "info",
          "success",
          "warning",
          "destructive",
        ],
        defaultValue: "default",
      },
      {
        type: "select",
        name: "weight",
        label: "Weight",
        options: ["auto", "regular", "medium", "semibold", "bold"],
        defaultValue: "auto",
      },
      {
        type: "boolean",
        name: "tabular",
        label: "Tabular",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Text
        variant={props.variant}
        tone={props.tone}
        weight={values.weight === "auto" ? undefined : values.weight}
        tabular={props.tabular}
        className="max-w-md text-center"
      >
        Shipped 1,284 orders in 24 hours
      </Text>
    ),
  }),

  toggle: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "outline"],
        defaultValue: "default",
      },
      size(SIZES),
      {
        type: "boolean",
        name: "defaultPressed",
        label: "Pressed",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <Toggle
        key={String(values.defaultPressed)}
        aria-label="Bookmark"
        variant={props.variant}
        size={props.size}
        defaultPressed={props.defaultPressed}
        disabled={props.disabled}
      >
        <BookmarkIcon
          data-icon-style="outline"
          className="group-aria-pressed/toggle:fill-foreground"
        />
        Bookmark
      </Toggle>
    ),
  }),

  folder: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "glass"],
        defaultValue: "default",
      },
      size(SIZES),
      {
        type: "select",
        name: "color",
        label: "Color",
        options: FOLDER_COLORS,
        defaultValue: "neutral",
      },
      {
        type: "boolean",
        name: "open",
        label: "Open",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Folder
        variant={props.variant}
        size={props.size}
        color={values.color === "neutral" ? undefined : values.color}
        open={props.open}
      >
        <FolderPreview>
          <FolderFiles>
            <FolderFile />
            <FolderFile />
            <FolderFile />
          </FolderFiles>
        </FolderPreview>
        <FolderTitle>
          <a href="#design-system">Design system</a>
        </FolderTitle>
        <FolderDescription>22 files · fonts and colours</FolderDescription>
      </Folder>
    ),
  }),

  "aspect-ratio": definePlayground({
    controls: [
      {
        type: "number",
        name: "ratio",
        label: "Ratio",
        min: 0.5,
        max: 2.5,
        step: 0.25,
        defaultValue: 1.5,
        isAlwaysWritten: true,
      },
    ],
    render: (_props, values) => (
      <AspectRatio
        ratio={values.ratio}
        className="w-full max-w-xs overflow-hidden rounded-xl bg-muted"
      >
        <img
          src={LANDSCAPE_SRC}
          alt="A rowing boat on a turquoise mountain lake"
          className="size-full object-cover"
        />
      </AspectRatio>
    ),
  }),

  pagination: definePlayground({
    controls: [
      {
        type: "number",
        name: "page",
        label: "Page",
        min: 1,
        max: 10,
        step: 1,
        defaultValue: 4,
      },
    ],
    render: (_props, values) => {
      // The first and last pages, and the current one with its neighbours.
      const middle = [values.page - 1, values.page, values.page + 1].filter(
        (page) => page > 1 && page < 10
      )
      const pages = [
        1,
        ...((middle[0] ?? 2) > 2 ? ["…"] : []),
        ...middle,
        ...((middle[middle.length - 1] ?? 9) < 9 ? ["…"] : []),
        10,
      ]
      return (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href="#" />
            </PaginationItem>
            {pages.map((page, index) => (
              <PaginationItem key={index}>
                {page === "…" ? (
                  <PaginationEllipsis />
                ) : (
                  <PaginationLink
                    href="#"
                    isActive={page === values.page || undefined}
                  >
                    {page}
                  </PaginationLink>
                )}
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext href="#" />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )
    },
  }),

  stepper: definePlayground({
    controls: [
      {
        type: "number",
        name: "value",
        label: "Step",
        min: 1,
        max: 5,
        step: 1,
        defaultValue: 2,
        isAlwaysWritten: true,
      },
      orientation,
      {
        type: "boolean",
        name: "track",
        label: "Track",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "invalid",
        label: "Invalid step",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Stepper
        value={values.value}
        orientation={props.orientation}
        track={props.track}
        aria-label="Workspace setup"
        className={values.orientation === "vertical" ? "max-w-xs" : "max-w-2xl"}
      >
        {SETUP_STEPS.map((step, index) => (
          <StepperItem
            key={step.title}
            step={index + 1}
            invalid={
              (values.invalid && index + 1 === values.value) || undefined
            }
          >
            <StepperIndicator />
            <StepperContent>
              <StepperTitle>{step.title}</StepperTitle>
              <StepperDescription>{step.description}</StepperDescription>
            </StepperContent>
          </StepperItem>
        ))}
      </Stepper>
    ),
  }),

  "theme-toggle": definePlayground({
    controls: [
      {
        type: "select",
        name: "transition",
        label: "Transition",
        options: THEME_TOGGLE_TRANSITIONS,
        defaultValue: "circle",
      },
      {
        type: "boolean",
        name: "blur",
        label: "Blur",
        defaultValue: false,
      },
      {
        type: "select",
        name: "start",
        label: "Start",
        options: THEME_TOGGLE_STARTS,
        defaultValue: "trigger",
      },
      {
        type: "select",
        name: "buttonVariant",
        label: "Button",
        options: BUTTON_VARIANTS,
        defaultValue: "ghost",
      },
    ],
    render: (props) => (
      <ThemeToggle
        theme={variable<ThemeToggleTheme | undefined>("theme")}
        onThemeChange={variable<(theme: ThemeToggleTheme) => void>("setTheme")}
        transition={props.transition}
        blur={props.blur}
        start={props.start}
        buttonVariant={props.buttonVariant}
      />
    ),
    stage: (example) => <ThemeToggleStage example={example} />,
  }),

  "bottom-nav": definePlayground({
    controls: [
      {
        type: "select",
        name: "labels",
        label: "Labels",
        options: ["active", "always", "never"],
        defaultValue: "active",
      },
      {
        type: "select",
        name: "active",
        label: "Current tab",
        options: ["Home", "Search", "Inbox", "Profile"],
        defaultValue: "Home",
      },
      {
        type: "boolean",
        name: "badge",
        label: "Badge",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "minimized",
        label: "Minimized",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <BottomNav
        labels={props.labels}
        minimized={props.minimized}
        aria-label="Main"
        className="max-w-xs"
      >
        <BottomNavItem
          label="Home"
          icon={<HouseIcon />}
          active={values.active === "Home" || undefined}
        />
        <BottomNavItem
          label="Search"
          icon={<SearchIcon />}
          active={values.active === "Search" || undefined}
        />
        <BottomNavItem
          label="Inbox"
          icon={<InboxIcon />}
          badge={values.badge ? 3 : undefined}
          active={values.active === "Inbox" || undefined}
        />
        <BottomNavItem
          label="Profile"
          icon={<UserIcon />}
          active={values.active === "Profile" || undefined}
        />
      </BottomNav>
    ),
  }),

  // Forms

  switch: definePlayground({
    controls: [
      size(SIZES),
      {
        type: "boolean",
        name: "defaultChecked",
        label: "Checked",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <Field orientation="horizontal" className="w-fit">
        <Switch
          key={String(values.defaultChecked)}
          id="airplane-mode"
          size={props.size}
          defaultChecked={props.defaultChecked}
          disabled={props.disabled}
        />
        <FieldLabel htmlFor="airplane-mode">Airplane mode</FieldLabel>
      </Field>
    ),
  }),

  slider: definePlayground({
    controls: [
      {
        type: "number",
        name: "defaultValue",
        label: "Value",
        min: 0,
        max: 100,
        step: 1,
        defaultValue: 50,
        isAlwaysWritten: true,
      },
      {
        type: "number",
        name: "step",
        label: "Step",
        min: 1,
        max: 25,
        step: 1,
        defaultValue: 1,
      },
      size(SIZES),
      {
        type: "boolean",
        name: "showSteps",
        label: "Show steps",
        defaultValue: false,
      },
      orientation,
      disabled,
    ],
    render: (props, values) => (
      <Slider
        key={`${values.defaultValue}-${values.orientation}`}
        defaultValue={[values.defaultValue]}
        step={props.step}
        size={props.size}
        showSteps={props.showSteps}
        orientation={props.orientation}
        disabled={props.disabled}
        aria-label="Volume"
        className={
          values.orientation === "vertical" ? "h-48" : "w-full max-w-xs"
        }
      />
    ),
  }),

  "radio-group": definePlayground({
    controls: [
      {
        type: "select",
        name: "defaultValue",
        label: "Selected",
        options: ["default", "comfortable", "compact"],
        defaultValue: "comfortable",
        isAlwaysWritten: true,
      },
      disabled,
    ],
    render: (props, values) => (
      <RadioGroup
        key={values.defaultValue}
        defaultValue={props.defaultValue}
        disabled={props.disabled}
        className="w-fit"
      >
        <Field orientation="horizontal">
          <RadioGroupItem value="default" id="density-default" />
          <FieldLabel htmlFor="density-default">Default</FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <RadioGroupItem value="comfortable" id="density-comfortable" />
          <FieldLabel htmlFor="density-comfortable">Comfortable</FieldLabel>
        </Field>
        <Field orientation="horizontal">
          <RadioGroupItem value="compact" id="density-compact" />
          <FieldLabel htmlFor="density-compact">Compact</FieldLabel>
        </Field>
      </RadioGroup>
    ),
  }),

  "toggle-group": definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "outline"],
        defaultValue: "outline",
        isAlwaysWritten: true,
      },
      size(SIZES),
      {
        type: "number",
        name: "spacing",
        label: "Spacing",
        min: 0,
        max: 4,
        step: 1,
        defaultValue: 2,
      },
      {
        type: "boolean",
        name: "multiple",
        label: "Multiple",
        defaultValue: true,
        isAlwaysWritten: true,
      },
      orientation,
      disabled,
    ],
    render: (props, values) => (
      <ToggleGroup
        key={String(values.multiple)}
        variant={props.variant}
        size={props.size}
        spacing={props.spacing}
        multiple={props.multiple}
        orientation={props.orientation}
        disabled={props.disabled}
        aria-label="Text style"
      >
        <ToggleGroupItem value="bold" aria-label="Bold">
          <BoldIcon />
        </ToggleGroupItem>
        <ToggleGroupItem value="italic" aria-label="Italic">
          <ItalicIcon />
        </ToggleGroupItem>
        <ToggleGroupItem value="underline" aria-label="Underline">
          <UnderlineIcon />
        </ToggleGroupItem>
      </ToggleGroup>
    ),
  }),

  select: definePlayground({
    controls: [
      size(["sm", "default"]),
      {
        type: "boolean",
        name: "alignItemWithTrigger",
        label: "Align with trigger",
        defaultValue: true,
      },
      disabled,
    ],
    render: (props) => (
      <Select
        items={FRAMEWORKS.map((framework) => ({
          value: framework,
          label: framework,
        }))}
        defaultValue="Next.js"
        disabled={props.disabled}
      >
        <SelectTrigger size={props.size} className="w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={props.alignItemWithTrigger}>
          <SelectGroup>
            {FRAMEWORKS.map((framework) => (
              <SelectItem key={framework} value={framework}>
                {framework}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    ),
  }),

  "input-otp": definePlayground({
    controls: [
      {
        type: "number",
        name: "maxLength",
        label: "Length",
        min: 4,
        max: 8,
        step: 2,
        defaultValue: 6,
        isAlwaysWritten: true,
      },
      disabled,
    ],
    render: (props, values) => {
      const half = values.maxLength / 2
      const slots = (from: number) =>
        Array.from({ length: half }, (_, index) => (
          <InputOTPSlot key={from + index} index={from + index} />
        ))
      return (
        <InputOTP
          key={values.maxLength}
          maxLength={props.maxLength ?? values.maxLength}
          disabled={props.disabled}
          aria-label="Verification code"
        >
          <InputOTPGroup>{slots(0)}</InputOTPGroup>
          <InputOTPSeparator />
          <InputOTPGroup>{slots(half)}</InputOTPGroup>
        </InputOTP>
      )
    },
  }),

  calendar: definePlayground({
    controls: [
      {
        type: "select",
        name: "mode",
        label: "Mode",
        options: ["single", "multiple", "range"],
        defaultValue: "single",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "captionLayout",
        label: "Caption",
        options: ["label", "dropdown", "dropdown-months", "dropdown-years"],
        defaultValue: "label",
      },
      {
        type: "select",
        name: "buttonVariant",
        label: "Buttons",
        options: BUTTON_VARIANTS,
        defaultValue: "ghost",
      },
      {
        type: "boolean",
        name: "showOutsideDays",
        label: "Outside days",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "showWeekNumber",
        label: "Week numbers",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Calendar
        key={values.mode}
        // Calendar's props depend on its mode; each mode takes these.
        mode={values.mode as "single"}
        captionLayout={props.captionLayout}
        buttonVariant={props.buttonVariant}
        showOutsideDays={props.showOutsideDays}
        showWeekNumber={props.showWeekNumber}
        className="rounded-lg border"
      />
    ),
  }),

  combobox: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "showClear",
        label: "Clear button",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "showTrigger",
        label: "Trigger",
        defaultValue: true,
      },
      disabled,
    ],
    render: (props) => (
      <Combobox items={FRAMEWORKS}>
        <ComboboxInput
          placeholder="Select a framework"
          showClear={props.showClear}
          showTrigger={props.showTrigger}
          disabled={props.disabled}
          className="w-64"
        />
        <ComboboxContent>
          <ComboboxEmpty>No frameworks found.</ComboboxEmpty>
          <ComboboxList>
            {withCode(
              "(item) => (\n  <ComboboxItem key={item} value={item}>\n    {item}\n  </ComboboxItem>\n)",
              (framework: string) => (
                <ComboboxItem key={framework} value={framework}>
                  {framework}
                </ComboboxItem>
              )
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    ),
  }),

  input: definePlayground({
    controls: [
      {
        type: "select",
        name: "type",
        label: "Type",
        options: ["text", "email", "password", "search", "number"],
        defaultValue: "email",
        isAlwaysWritten: true,
      },
      {
        type: "text",
        name: "placeholder",
        label: "Placeholder",
        defaultValue: "you@example.com",
        isAlwaysWritten: true,
      },
      disabled,
    ],
    render: (props, values) => (
      <Input
        key={values.type}
        type={props.type}
        placeholder={props.placeholder}
        disabled={props.disabled}
        aria-label="Email"
        className="max-w-xs"
      />
    ),
  }),

  "input-group": definePlayground({
    controls: [
      {
        type: "select",
        name: "align",
        label: "Icon",
        options: ["inline-start", "inline-end"],
        defaultValue: "inline-start",
      },
      {
        type: "boolean",
        name: "results",
        label: "Results",
        defaultValue: true,
      },
      disabled,
    ],
    render: (props, values) => (
      <InputGroup className="max-w-xs">
        <InputGroupInput
          placeholder="Search…"
          aria-label="Search"
          disabled={props.disabled}
        />
        <InputGroupAddon align={props.align}>
          <SearchIcon />
        </InputGroupAddon>
        {values.results ? (
          <InputGroupAddon align="inline-end">12 results</InputGroupAddon>
        ) : null}
      </InputGroup>
    ),
  }),

  textarea: definePlayground({
    controls: [
      {
        type: "text",
        name: "placeholder",
        label: "Placeholder",
        defaultValue: "Type your message…",
        isAlwaysWritten: true,
      },
      disabled,
    ],
    render: (props) => (
      <Textarea
        placeholder={props.placeholder}
        disabled={props.disabled}
        aria-label="Message"
        className="max-w-sm"
      />
    ),
  }),

  field: definePlayground({
    controls: [
      {
        type: "select",
        name: "orientation",
        label: "Orientation",
        options: ["vertical", "horizontal", "responsive"],
        defaultValue: "vertical",
      },
      disabled,
    ],
    render: (props) => (
      <Field
        orientation={props.orientation}
        data-disabled={props.disabled}
        className="max-w-sm"
      >
        <FieldContent>
          <FieldLabel htmlFor="username">Username</FieldLabel>
          <FieldDescription>Shown on your public profile.</FieldDescription>
        </FieldContent>
        <Input id="username" placeholder="ada" disabled={props.disabled} />
      </Field>
    ),
  }),

  "button-group": definePlayground({
    controls: [orientation],
    render: (props) => (
      <ButtonGroup orientation={props.orientation} aria-label="Edit">
        <Button variant="outline">Undo</Button>
        <Button variant="outline">Redo</Button>
        <Button variant="outline">History</Button>
      </ButtonGroup>
    ),
  }),

  "hold-button": definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "destructive"],
        defaultValue: "destructive",
        isAlwaysWritten: true,
      },
      size(SIZES),
      {
        type: "number",
        name: "duration",
        label: "Duration",
        min: 300,
        max: 3000,
        step: 100,
        defaultValue: 1200,
        unit: "ms",
      },
      disabled,
    ],
    render: (props) => (
      <HoldButton
        variant={props.variant}
        size={props.size}
        duration={props.duration}
        disabled={props.disabled}
        onHoldComplete={withCode("() => deleteProject()", () => {
          holdEvents.dispatchEvent(new Event("done"))
        })}
      >
        <TrashIcon />
        Delete project
      </HoldButton>
    ),
    stage: (example) => <HoldResult>{example}</HoldResult>,
  }),

  rating: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: STATUS_VARIANTS,
        defaultValue: "default",
      },
      size(SIZES),
      {
        type: "number",
        name: "max",
        label: "Stars",
        min: 3,
        max: 10,
        step: 1,
        defaultValue: 5,
      },
      {
        type: "select",
        name: "step",
        label: "Step",
        options: ["1", "0.5"],
        defaultValue: "0.5",
      },
      {
        type: "boolean",
        name: "readOnly",
        label: "Read only",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <Rating
        key={values.step}
        defaultValue={3.5}
        step={values.step === "1" ? 1 : 0.5}
        variant={props.variant}
        size={props.size}
        max={props.max}
        readOnly={props.readOnly}
        disabled={props.disabled}
        aria-label="Your rating"
      />
    ),
  }),

  "slide-to-confirm": definePlayground({
    controls: [
      {
        type: "text",
        name: "confirmingLabel",
        label: "Confirming",
        defaultValue: "Paying",
        isAlwaysWritten: true,
      },
      {
        type: "text",
        name: "confirmedLabel",
        label: "Confirmed",
        defaultValue: "Paid",
        isAlwaysWritten: true,
      },
      disabled,
    ],
    render: (props) => (
      <SlideToConfirm
        confirmingLabel={props.confirmingLabel}
        confirmedLabel={props.confirmedLabel}
        disabled={props.disabled}
        onConfirm={withCode(
          "() => payInvoice()",
          () => new Promise((resolve) => window.setTimeout(resolve, 1200))
        )}
        className="w-full max-w-sm"
      >
        Slide to pay $240.00
      </SlideToConfirm>
    ),
  }),

  "password-strength": definePlayground({
    controls: [
      {
        type: "text",
        name: "value",
        label: "Password",
        defaultValue: "sunflower24",
        isAlwaysWritten: true,
      },
    ],
    render: (_props, values) => (
      <PasswordStrength value={values.value} className="w-full max-w-xs" />
    ),
  }),

  "date-picker": definePlayground({
    controls: [
      {
        type: "select",
        name: "granularity",
        label: "Granularity",
        options: ["day", "month", "year"],
        defaultValue: "day",
      },
      {
        type: "boolean",
        name: "hasTime",
        label: "Time",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "editable",
        label: "Editable",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <DatePicker
        key={`${values.granularity}-${values.hasTime}`}
        granularity={props.granularity}
        hasTime={props.hasTime}
        editable={props.editable}
        disabled={props.disabled}
        aria-label="Publish date"
        className="max-w-64"
      />
    ),
  }),

  "time-input": definePlayground({
    controls: [
      {
        type: "select",
        name: "hourCycle",
        label: "Hour cycle",
        options: ["auto", "12", "24"],
        defaultValue: "auto",
      },
      {
        type: "select",
        name: "step",
        label: "Minute step",
        options: ["1", "5", "15", "30"],
        defaultValue: "1",
      },
      {
        type: "boolean",
        name: "hasSeconds",
        label: "Seconds",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <TimeInput
        key={JSON.stringify(values)}
        hourCycle={
          values.hourCycle === "12"
            ? 12
            : values.hourCycle === "24"
              ? 24
              : undefined
        }
        step={props.step === undefined ? undefined : Number(props.step)}
        hasSeconds={props.hasSeconds}
        disabled={props.disabled}
        aria-label="Start time"
        placeholder="Pick or type a time"
        className="max-w-48"
      />
    ),
  }),

  "multi-select": definePlayground({
    controls: [
      {
        type: "boolean",
        name: "aria-invalid",
        label: "Invalid",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props) => (
      <MultiSelect
        items={LANGUAGES}
        defaultValue={["TypeScript", "Rust"]}
        disabled={props.disabled}
      >
        <MultiSelectTrigger className="w-full max-w-sm">
          <MultiSelectValue />
          <MultiSelectInput
            aria-label="Languages"
            aria-invalid={props["aria-invalid"]}
            placeholder="Add languages"
          />
        </MultiSelectTrigger>
        <MultiSelectContent>
          <MultiSelectEmpty>No languages found.</MultiSelectEmpty>
          <MultiSelectList>
            {withCode(
              "(language) => (\n  <MultiSelectItem key={language} value={language}>\n    {language}\n  </MultiSelectItem>\n)",
              (language: string) => (
                <MultiSelectItem key={language} value={language}>
                  {language}
                </MultiSelectItem>
              )
            )}
          </MultiSelectList>
        </MultiSelectContent>
      </MultiSelect>
    ),
  }),

  "color-picker": definePlayground({
    controls: [
      size(["sm", "default", "lg"]),
      {
        type: "select",
        name: "defaultFormat",
        label: "Format",
        options: COLOR_FORMATS,
        defaultValue: "hex",
      },
      {
        type: "boolean",
        name: "swatches",
        label: "Swatches",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "hideEyedropper",
        label: "Hide eyedropper",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <ColorPicker
        key={values.defaultFormat}
        defaultValue="#6b97ff"
        defaultFormat={props.defaultFormat}
        size={props.size}
        swatches={values.swatches ? SWATCHES : undefined}
        hideEyedropper={props.hideEyedropper}
      />
    ),
  }),

  "file-upload": definePlayground({
    controls: [
      {
        type: "select",
        name: "accept",
        label: "Accept",
        options: ["any", "image/*", ".pdf"],
        defaultValue: "any",
      },
      {
        type: "boolean",
        name: "multiple",
        label: "Multiple",
        defaultValue: true,
        isAlwaysWritten: true,
      },
      {
        type: "number",
        name: "maxFiles",
        label: "Max files",
        min: 1,
        max: 10,
        step: 1,
        defaultValue: 5,
        isAlwaysWritten: true,
      },
      disabled,
    ],
    render: (props, values) => (
      <FileUpload
        key={JSON.stringify(values)}
        accept={values.accept === "any" ? undefined : values.accept}
        multiple={props.multiple}
        maxFiles={props.maxFiles}
        maxSize={5242880}
        disabled={props.disabled}
        className="w-full max-w-md"
      />
    ),
  }),

  attachment: definePlayground({
    controls: [
      {
        type: "select",
        name: "state",
        label: "State",
        options: ["idle", "uploading", "processing", "error", "done"],
        defaultValue: "done",
      },
      size(["default", "sm", "xs"]),
      orientation,
      {
        type: "boolean",
        name: "removable",
        label: "Removable",
        defaultValue: true,
      },
    ],
    render: (props, values) => (
      <Attachment
        file={{ name: "q3-report.pdf", type: "application/pdf", size: 2400000 }}
        state={props.state}
        size={props.size}
        orientation={props.orientation}
        onRemove={
          values.removable
            ? withCode("() => removeFile()", () => {})
            : undefined
        }
      />
    ),
  }),

  // Layout

  alert: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ALERT_VARIANTS,
        defaultValue: "info",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "contrast",
        label: "Contrast",
        options: ["low", "high"],
        defaultValue: "low",
      },
    ],
    render: (props, values) => {
      const Icon = values.variant === "success" ? CircleCheckIcon : InfoIcon
      return (
        <Alert
          variant={props.variant}
          contrast={props.contrast}
          className="max-w-md"
        >
          <Icon />
          <AlertTitle>Your export is ready</AlertTitle>
          <AlertDescription>
            The CSV of 1,284 invoices has been sent to your email.
          </AlertDescription>
        </Alert>
      )
    },
  }),

  "alert-dialog": definePlayground({
    controls: [size(["default", "sm"])],
    render: (props) => (
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" />}>
          Delete project
        </AlertDialogTrigger>
        <AlertDialogContent size={props.size}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this project?</AlertDialogTitle>
            <AlertDialogDescription>
              Its 24 files and their history are removed for everyone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ),
  }),

  card: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "muted", "tray"],
        defaultValue: "default",
      },
      size(["default", "sm"]),
    ],
    render: (props) => (
      <Card
        variant={props.variant}
        size={props.size}
        className="w-full max-w-sm"
      >
        <CardHeader>
          <CardTitle>Team plan</CardTitle>
          <CardDescription>Five seats, billed yearly.</CardDescription>
          <CardAction>
            <Badge variant="secondary">Current</Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Renews on March 3. You can add seats at any time.
        </CardContent>
        <CardFooter>
          <Button variant="outline" className="w-full">
            Manage plan
          </Button>
        </CardFooter>
      </Card>
    ),
  }),

  accordion: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "multiple",
        label: "Multiple",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <Accordion
        key={String(values.multiple)}
        defaultValue={["shipping"]}
        multiple={props.multiple}
        disabled={props.disabled}
        className="w-full max-w-md"
      >
        <AccordionItem value="shipping">
          <AccordionTrigger>What are your shipping options?</AccordionTrigger>
          <AccordionContent>
            Standard (5–7 days), express (2–3 days) and overnight.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="returns">
          <AccordionTrigger>What is your return policy?</AccordionTrigger>
          <AccordionContent>
            Returns are accepted within 30 days, unused and in their box.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="support">
          <AccordionTrigger>How do I reach support?</AccordionTrigger>
          <AccordionContent>
            By email or chat. We answer within a working day.
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    ),
  }),

  tooltip: definePlayground({
    controls: [
      side("top"),
      align("center"),
      {
        type: "boolean",
        name: "arrow",
        label: "Arrow",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <Tooltip>
        <TooltipTrigger render={<Button variant="outline" />}>
          Hover me
        </TooltipTrigger>
        <TooltipContent
          side={props.side}
          align={props.align}
          arrow={props.arrow}
        >
          Add to library
        </TooltipContent>
      </Tooltip>
    ),
  }),

  popover: definePlayground({
    controls: [side("bottom"), align("center")],
    render: (props) => (
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>
          Share
        </PopoverTrigger>
        <PopoverContent side={props.side} align={props.align}>
          <PopoverHeader>
            <PopoverTitle>Share this file</PopoverTitle>
            <PopoverDescription>
              Anyone with the link can view it.
            </PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    ),
  }),

  "hover-card": definePlayground({
    controls: [side("bottom"), align("center")],
    render: (props) => (
      <HoverCard>
        <HoverCardTrigger render={<Button variant="link" />}>
          @fabricator
        </HoverCardTrigger>
        <HoverCardContent
          side={props.side}
          align={props.align}
          className="w-72"
        >
          <Item size="sm">
            <ItemMedia>
              <Avatar src={AVATAR_SRC} alt="Gabriel Espinheira" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>Fabricator UI</ItemTitle>
              <ItemDescription>Components for web and native.</ItemDescription>
            </ItemContent>
          </Item>
        </HoverCardContent>
      </HoverCard>
    ),
  }),

  sheet: definePlayground({
    controls: [
      side("right"),
      {
        type: "boolean",
        name: "showCloseButton",
        label: "Close button",
        defaultValue: true,
      },
    ],
    render: (props) => (
      <Sheet>
        <SheetTrigger render={<Button variant="outline" />}>
          Open sheet
        </SheetTrigger>
        <SheetContent side={props.side} showCloseButton={props.showCloseButton}>
          <SheetHeader>
            <SheetTitle>Edit profile</SheetTitle>
            <SheetDescription>
              Changes are saved as you make them.
            </SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    ),
  }),

  dialog: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "showCloseButton",
        label: "Close button",
        defaultValue: true,
      },
    ],
    render: (props) => (
      <Dialog>
        <DialogTrigger render={<Button variant="outline" />}>
          Invite people
        </DialogTrigger>
        <DialogContent showCloseButton={props.showCloseButton}>
          <DialogHeader>
            <DialogTitle>Invite people</DialogTitle>
            <DialogDescription>
              They get an email with a link to join the workspace.
            </DialogDescription>
          </DialogHeader>
          <Input
            type="email"
            placeholder="name@example.com"
            aria-label="Email"
          />
          <DialogFooter>
            <Button>Send invite</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ),
  }),

  empty: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Media",
        options: ["default", "icon"],
        defaultValue: "icon",
        isAlwaysWritten: true,
      },
    ],
    render: (props) => (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant={props.variant}>
            <FolderIcon />
          </EmptyMedia>
          <EmptyTitle>No projects yet</EmptyTitle>
          <EmptyDescription>
            Create your first project to see it here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button>Create project</Button>
        </EmptyContent>
      </Empty>
    ),
  }),

  item: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "outline", "muted"],
        defaultValue: "outline",
        isAlwaysWritten: true,
      },
      size(["default", "sm", "xs"]),
    ],
    render: (props) => (
      <Item variant={props.variant} size={props.size} className="max-w-md">
        <ItemMedia variant="icon">
          <BadgeCheckIcon />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Your profile is verified</ItemTitle>
          <ItemDescription>
            People see a badge beside your name.
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          <ChevronRightIcon />
        </ItemActions>
      </Item>
    ),
  }),

  toolbar: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "ghost", "inverted"],
        defaultValue: "default",
      },
      size(SIZES),
    ],
    render: (props) => (
      <Toolbar
        variant={props.variant}
        size={props.size}
        aria-label="Formatting"
      >
        <ToolbarToggleGroup
          multiple
          defaultValue={["bold"]}
          aria-label="Text style"
        >
          <ToolbarToggleItem value="bold" size="icon" aria-label="Bold">
            <BoldIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem value="italic" size="icon" aria-label="Italic">
            <ItalicIcon />
          </ToolbarToggleItem>
          <ToolbarToggleItem
            value="underline"
            size="icon"
            aria-label="Underline"
          >
            <UnderlineIcon />
          </ToolbarToggleItem>
        </ToolbarToggleGroup>
        <ToolbarSeparator />
        <ToolbarGroup>
          <ToolbarButton size="icon" aria-label="Bulleted list">
            <ListIcon />
          </ToolbarButton>
          <ToolbarButton size="icon" aria-label="Insert link">
            <LinkIcon />
          </ToolbarButton>
          <ToolbarButton size="icon" aria-label="Comment">
            <MessageCircleIcon />
          </ToolbarButton>
        </ToolbarGroup>
      </Toolbar>
    ),
  }),

  toast: definePlayground({
    controls: [
      {
        type: "select",
        name: "type",
        label: "Type",
        options: ["none", "success", "info", "warning", "error", "loading"],
        defaultValue: "success",
      },
      {
        type: "boolean",
        name: "description",
        label: "Description",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "action",
        label: "Action",
        defaultValue: false,
      },
    ],
    render: (_props, values) => {
      const options = {
        title: "Event created",
        ...(values.description && {
          description: "Sunday, December 3 at 9:00 AM",
        }),
        ...(values.type !== "none" && { type: values.type }),
        ...(values.action && { actionProps: { children: "Undo" } }),
      }
      const source = [
        "() =>",
        "  toast.add({",
        ...Object.entries(options).map(
          ([key, value]) =>
            `    ${key}: ${typeof value === "string" ? JSON.stringify(value) : '{ children: "Undo" }'},`
        ),
        "  })",
      ].join("\n")
      return (
        <Button
          variant="outline"
          onClick={withCode(source, () => void toast.toast.add(options))}
        >
          Show toast
        </Button>
      )
    },
  }),

  collapsible: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "defaultOpen",
        label: "Open",
        defaultValue: false,
      },
      disabled,
    ],
    render: (props, values) => (
      <Collapsible
        key={String(values.defaultOpen)}
        defaultOpen={props.defaultOpen}
        disabled={props.disabled}
        className="flex w-full max-w-xs flex-col gap-2"
      >
        <CollapsibleTrigger render={<Button variant="outline" />}>
          Show 2 more files
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-1 text-sm">
          <span>button.tsx</span>
          <span>dialog.tsx</span>
        </CollapsibleContent>
      </Collapsible>
    ),
  }),

  command: definePlayground({
    controls: [
      size(SIZES),
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <Command
        size={props.size}
        loading={props.loading}
        className="w-80 rounded-lg border"
      >
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Suggestions">
            <CommandItem>
              <PlusIcon />
              New file
              <CommandShortcut>⌘N</CommandShortcut>
            </CommandItem>
            <CommandItem>
              <SearchIcon />
              Search files
              <CommandShortcut>⌘P</CommandShortcut>
            </CommandItem>
            <CommandItem>
              <GitBranchIcon />
              Switch branch
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    ),
  }),

  drawer: definePlayground({
    controls: [
      {
        type: "select",
        name: "swipeDirection",
        label: "Swipe direction",
        options: ["down", "up", "left", "right"],
        defaultValue: "down",
      },
      {
        type: "select",
        name: "overlay",
        label: "Overlay",
        options: ["fade", "static", "none"],
        defaultValue: "fade",
      },
      {
        type: "boolean",
        name: "showSwipeHandle",
        label: "Swipe handle",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <Drawer
        swipeDirection={props.swipeDirection}
        overlay={props.overlay}
        showSwipeHandle={props.showSwipeHandle}
      >
        <DrawerTrigger render={<Button variant="outline" />}>
          Archive messages
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Archive 12 messages?</DrawerTitle>
            <DrawerDescription>
              They move to Archive and leave your inbox.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter>
            <Button>Archive</Button>
            <DrawerClose render={<Button variant="outline" />}>
              Cancel
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    ),
  }),

  resizable: definePlayground({
    controls: [
      orientation,
      {
        type: "select",
        name: "variant",
        label: "Handle",
        options: ["line", "gutter"],
        defaultValue: "line",
      },
      {
        type: "boolean",
        name: "withHandle",
        label: "Grip",
        defaultValue: true,
        isAlwaysWritten: true,
      },
    ],
    render: (props, values) =>
      // A gutter parts cards, which bring their own surface; a line divides one.
      values.variant === "gutter" ? (
        <ResizablePanelGroup
          key={values.orientation}
          orientation={props.orientation}
          className="h-60 max-w-md"
        >
          <ResizablePanel defaultSize="40%" minSize="20%" className="p-1">
            <Card className="h-full items-center justify-center font-medium">
              Inbox
            </Card>
          </ResizablePanel>
          <ResizableHandle
            variant={props.variant}
            withHandle={props.withHandle}
          />
          <ResizablePanel defaultSize="60%" minSize="20%" className="p-1">
            <Card className="h-full items-center justify-center font-medium">
              Q3 invoice
            </Card>
          </ResizablePanel>
        </ResizablePanelGroup>
      ) : (
        <ResizablePanelGroup
          key={values.orientation}
          orientation={props.orientation}
          className="h-60 max-w-md rounded-(--radius-surface) bg-card shadow-surface-2"
        >
          <ResizablePanel
            defaultSize="40%"
            minSize="20%"
            className="flex items-center justify-center p-4 type-base font-medium"
          >
            Inbox
          </ResizablePanel>
          <ResizableHandle
            variant={props.variant}
            withHandle={props.withHandle}
          />
          <ResizablePanel
            defaultSize="60%"
            minSize="20%"
            className="flex items-center justify-center p-4 type-base font-medium"
          >
            Q3 invoice
          </ResizablePanel>
        </ResizablePanelGroup>
      ),
  }),

  "scroll-area": definePlayground({
    controls: [
      {
        type: "select",
        name: "fade",
        label: "Fade",
        options: ["none", "fade", "blur"],
        defaultValue: "none",
      },
      {
        type: "boolean",
        name: "scrollbar",
        label: "Scrollbar",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "smooth",
        label: "Smooth",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Scroll
        fade={
          values.fade === "blur" ? "blur" : values.fade === "fade" || undefined
        }
        scrollbar={props.scrollbar}
        smooth={props.smooth}
        aria-label="Releases"
        className="h-72 w-48 rounded-lg border"
      >
        <div className="flex flex-col gap-3 p-4 text-sm">
          {RELEASES.map((release) => (
            <span key={release}>{release}</span>
          ))}
        </div>
      </Scroll>
    ),
  }),

  carousel: definePlayground({
    controls: [
      orientation,
      {
        type: "select",
        name: "controls",
        label: "Controls",
        options: ["dots", "arrows"],
        defaultValue: "dots",
      },
      {
        type: "boolean",
        name: "loop",
        label: "Loop",
        defaultValue: false,
      },
    ],
    render: (props, values) => {
      const isVertical = values.orientation === "vertical"
      return (
        <Carousel
          key={`${values.orientation}-${values.loop}`}
          orientation={props.orientation}
          opts={values.loop ? { loop: true } : undefined}
          className="w-full max-w-xs"
        >
          <CarouselContent className={isVertical ? "h-64" : undefined}>
            {[1, 2, 3, 4, 5].map((slide) => (
              <CarouselItem
                key={slide}
                className={isVertical ? "basis-1/2" : undefined}
              >
                <div
                  className={
                    isVertical
                      ? "flex h-full items-center justify-center rounded-lg bg-muted text-3xl font-semibold"
                      : "flex aspect-square items-center justify-center rounded-lg bg-muted text-4xl font-semibold"
                  }
                >
                  {slide}
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {values.controls === "arrows" ? (
            <>
              <CarouselPrevious />
              <CarouselNext />
            </>
          ) : (
            <CarouselDots />
          )}
        </Carousel>
      )
    },
  }),

  device: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["safari", "chrome", "windows", "iphone", "ipad", "android"],
        defaultValue: "safari",
      },
      {
        type: "boolean",
        name: "showStatusBar",
        label: "Status bar",
        defaultValue: true,
      },
    ],
    render: (props, values) => {
      const isHandheld = ["iphone", "ipad", "android"].includes(values.variant)
      return (
        <Device
          variant={props.variant}
          url={isHandheld ? undefined : "acme.com/dashboard"}
          title={
            values.variant === "safari" || isHandheld
              ? undefined
              : "Dashboard · Acme"
          }
          showStatusBar={props.showStatusBar}
          className={
            values.variant === "ipad"
              ? "w-full max-w-sm"
              : isHandheld
                ? "w-56"
                : "w-full max-w-xl"
          }
        >
          <div
            className={
              isHandheld
                ? "flex h-full flex-col gap-1 bg-background px-5 pt-(--device-inset-top)"
                : "flex aspect-video flex-col justify-center gap-1 bg-background p-8"
            }
          >
            <span className="text-sm text-muted-foreground">Cash balance</span>
            <span className="text-3xl font-semibold tabular-nums">
              $1,284,310
            </span>
          </div>
        </Device>
      )
    },
  }),

  "image-compare": definePlayground({
    controls: [
      {
        type: "number",
        name: "defaultValue",
        label: "Position",
        min: 0,
        max: 100,
        step: 1,
        defaultValue: 50,
        unit: "%",
      },
      {
        type: "boolean",
        name: "hasLabels",
        label: "Labels",
        defaultValue: true,
      },
      disabled,
    ],
    render: (props, values) => (
      <ImageCompare
        key={values.defaultValue}
        beforeSrc="/media/image-compare-before.webp"
        afterSrc="/media/image-compare-after.webp"
        beforeAlt="A fishing village on a rocky coast at sunset, straight from the camera"
        afterAlt="The same village after a warm colour grade"
        defaultValue={props.defaultValue}
        hasLabels={props.hasLabels}
        disabled={props.disabled}
        className="w-full max-w-xl"
      />
    ),
  }),

  // Charts

  delta: definePlayground({
    controls: [
      {
        type: "number",
        name: "change",
        label: "Change",
        min: -25,
        max: 25,
        step: 0.1,
        defaultValue: 12.4,
        isAlwaysWritten: true,
      },
      {
        type: "boolean",
        name: "isGoodWhenUp",
        label: "Good when up",
        defaultValue: true,
      },
      {
        type: "select",
        name: "unit",
        label: "Unit",
        options: ["%", "pt"],
        defaultValue: "%",
      },
    ],
    render: (props, values) => (
      <Delta
        change={values.change}
        isGoodWhenUp={props.isGoodWhenUp}
        unit={props.unit}
      />
    ),
  }),

  "area-chart": definePlayground({
    controls: [
      {
        type: "select",
        name: "curve",
        label: "Curve",
        options: ["smooth", "linear", "step"],
        defaultValue: "smooth",
      },
      {
        type: "select",
        name: "stack",
        label: "Stack",
        options: ["none", "stacked", "expand"],
        defaultValue: "none",
      },
      {
        type: "boolean",
        name: "minimal",
        label: "Minimal",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <AreaChart
        data={REVENUE}
        index="month"
        config={REVENUE_CONFIG}
        label="Monthly revenue"
        curve={props.curve}
        stack={props.stack}
        minimal={props.minimal}
        loading={props.loading}
        className="max-w-lg"
      />
    ),
  }),

  "bar-chart": definePlayground({
    controls: [
      {
        type: "select",
        name: "layout",
        label: "Layout",
        options: ["vertical", "horizontal"],
        defaultValue: "vertical",
      },
      {
        type: "select",
        name: "stack",
        label: "Stack",
        options: ["none", "stacked"],
        defaultValue: "none",
      },
      {
        type: "boolean",
        name: "minimal",
        label: "Minimal",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <BarChart
        data={VISITORS}
        index="month"
        config={VISITORS_CONFIG}
        label="Visitors by device"
        layout={props.layout}
        stack={props.stack}
        minimal={props.minimal}
        loading={props.loading}
        className="max-w-lg"
      />
    ),
  }),

  "line-chart": definePlayground({
    controls: [
      {
        type: "select",
        name: "curve",
        label: "Curve",
        options: ["smooth", "linear", "step"],
        defaultValue: "smooth",
      },
      {
        type: "boolean",
        name: "legend",
        label: "Legend",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "minimal",
        label: "Minimal",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <LineChart
        data={REVENUE}
        index="month"
        config={REVENUE_CONFIG}
        label="Monthly revenue"
        curve={props.curve}
        legend={props.legend}
        minimal={props.minimal}
        loading={props.loading}
        className="max-w-lg"
      />
    ),
  }),

  "pie-chart": definePlayground({
    controls: [
      {
        type: "boolean",
        name: "labels",
        label: "Slice labels",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "legend",
        label: "Legend",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <PieChart
        data={TRAFFIC}
        label="Visits by source"
        labels={props.labels}
        legend={props.legend}
        loading={props.loading}
        className="max-w-sm"
      />
    ),
  }),

  "donut-chart": definePlayground({
    controls: [
      {
        type: "boolean",
        name: "list",
        label: "Value list",
        defaultValue: true,
      },
      {
        type: "text",
        name: "centerLabel",
        label: "Center label",
        defaultValue: "Visits",
        isAlwaysWritten: true,
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <DonutChart
        data={TRAFFIC}
        label="Visits by source"
        list={props.list}
        centerLabel={props.centerLabel}
        loading={props.loading}
        className="max-w-lg"
      />
    ),
  }),

  "radial-chart": definePlayground({
    controls: [
      {
        type: "select",
        name: "shape",
        label: "Shape",
        options: ["full", "half"],
        defaultValue: "full",
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <RadialChart
        data={GOALS}
        nameKey="goal"
        maxKey="target"
        label="Quarterly goals"
        shape={props.shape}
        loading={props.loading}
        className="max-w-md"
      />
    ),
  }),

  "funnel-chart": definePlayground({
    controls: [
      {
        type: "select",
        name: "orientation",
        label: "Orientation",
        options: ["vertical", "horizontal"],
        defaultValue: "vertical",
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <FunnelChart
        data={SIGN_UPS}
        nameKey="stage"
        valueKey="people"
        label="Sign-up funnel"
        orientation={props.orientation}
        loading={props.loading}
        className="max-w-xl"
      />
    ),
  }),

  "particle-chart": definePlayground({
    controls: [
      {
        type: "select",
        name: "grain",
        label: "Grain",
        options: ["circle", "square"],
        defaultValue: "circle",
      },
      {
        type: "select",
        name: "pour",
        label: "Pour",
        options: ["stream", "rain"],
        defaultValue: "stream",
      },
      {
        type: "boolean",
        name: "track",
        label: "Track",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "values",
        label: "Values",
        defaultValue: true,
      },
    ],
    render: (props, values) => (
      <ParticleChart
        // A new grain or pour pours the chart again.
        key={`${values.grain}-${values.pour}`}
        data={CHANNELS}
        nameKey="channel"
        valueKey="visits"
        max={50}
        label="Visits by channel"
        grain={props.grain}
        pour={props.pour}
        track={props.track}
        values={props.values}
        className="max-w-lg"
      />
    ),
  }),

  "instrument-dial": definePlayground({
    controls: [
      {
        type: "select",
        name: "shape",
        label: "Shape",
        options: ["arc", "full", "half"],
        defaultValue: "arc",
      },
      {
        type: "boolean",
        name: "needle",
        label: "Needle",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "numerals",
        label: "Numerals",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "stepped",
        label: "Stepped",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <InstrumentDial
        data={SERVICE_HEALTH}
        minKey="min"
        maxKey="max"
        label="Service health"
        shape={props.shape}
        needle={props.needle}
        numerals={props.numerals}
        stepped={props.stepped}
        className="max-w-lg"
      />
    ),
  }),

  "signal-map": definePlayground({
    controls: [
      {
        type: "select",
        name: "projection",
        label: "Projection",
        options: ["miller", "equirectangular", "natural"],
        defaultValue: "miller",
      },
      {
        type: "select",
        name: "grid",
        label: "Grid",
        options: ["hex", "square"],
        defaultValue: "hex",
      },
      {
        type: "select",
        name: "dotShape",
        label: "Dots",
        options: ["circle", "square"],
        defaultValue: "circle",
      },
      {
        type: "select",
        name: "labels",
        label: "Labels",
        options: ["hover", "always", "none"],
        defaultValue: "hover",
      },
      {
        type: "boolean",
        name: "ocean",
        label: "Ocean",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "trace",
        label: "Trace",
        defaultValue: true,
      },
    ],
    render: (props) => (
      <SignalMap
        points={EDGE_POINTS}
        label="Edge network latency"
        projection={props.projection}
        grid={props.grid}
        dotShape={props.dotShape}
        labels={props.labels}
        ocean={props.ocean}
        trace={props.trace}
        className="w-full max-w-2xl"
      />
    ),
  }),

  "segmented-meter": definePlayground({
    controls: [
      {
        type: "number",
        name: "video",
        label: "Video",
        min: 0,
        max: 64,
        step: 1,
        defaultValue: 41,
        unit: " GB",
      },
      {
        type: "number",
        name: "max",
        label: "Capacity",
        min: 128,
        max: 512,
        step: 128,
        defaultValue: 128,
        unit: " GB",
        isAlwaysWritten: true,
      },
    ],
    render: (_props, values) => (
      <SegmentedMeter
        label="Storage"
        segments={[
          { label: "Photos", value: 18.4 },
          { label: "Video", value: values.video },
          { label: "Apps", value: 22.1 },
          { label: "Other", value: 6.3 },
        ]}
        max={values.max}
        formatValue={withCode(
          "(value) => `${value} GB`",
          (value: number) => `${value} GB`
        )}
        className="w-full max-w-md"
      />
    ),
  }),

  // AI

  marker: definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "separator", "border"],
        defaultValue: "default",
      },
    ],
    render: (props) => (
      <Marker variant={props.variant} className="w-full max-w-sm">
        <MarkerIcon>
          <GitBranchIcon />
        </MarkerIcon>
        <MarkerContent>Switched to a new branch</MarkerContent>
      </Marker>
    ),
  }),

  message: definePlayground({
    controls: [
      {
        type: "select",
        name: "align",
        label: "Align",
        options: ["start", "end"],
        defaultValue: "start",
      },
      {
        type: "select",
        name: "variant",
        label: "Bubble",
        options: [
          "default",
          "secondary",
          "muted",
          "tinted",
          "outline",
          "ghost",
          "destructive",
        ],
        defaultValue: "default",
      },
    ],
    render: (props) => (
      <Message align={props.align} className="w-full max-w-md">
        <MessageContent>
          <MessageBubble variant={props.variant}>
            <MessageBubbleContent>
              Can you pull the three covers into the dashboard PDF?
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
    ),
  }),

  "chat-input": definePlayground({
    controls: [
      {
        type: "select",
        name: "layout",
        label: "Layout",
        options: ["default", "large"],
        defaultValue: "default",
      },
      {
        type: "select",
        name: "status",
        label: "Status",
        options: ["ready", "submitted", "streaming", "error"],
        defaultValue: "ready",
      },
      disabled,
    ],
    render: (props) => (
      <ChatInput
        layout={props.layout}
        status={props.status}
        disabled={props.disabled}
        onSubmit={withCode("(value) => send(value)", () => {})}
        onStop={withCode("() => stop()", () => {})}
        className="w-full max-w-xl"
      >
        <ChatInputTextarea placeholder="Ask anything" />
        <ChatInputFooter>
          <ChatInputTools>
            <ChatInputButton aria-label="Add to message">
              <PlusIcon />
            </ChatInputButton>
          </ChatInputTools>
          <ChatInputActions>
            <ChatInputSubmit />
          </ChatInputActions>
        </ChatInputFooter>
      </ChatInput>
    ),
  }),

  markdown: definePlayground({
    controls: [
      size(SIZES),
      {
        type: "boolean",
        name: "streaming",
        label: "Streaming",
        defaultValue: false,
      },
    ],
    render: (props) => (
      <Markdown
        size={props.size}
        streaming={props.streaming}
        className="max-w-md"
      >
        **Deploy finished.** Three services were updated in `us-east-1`. The
        [release notes](https://fabricator.sharphaw.com/docs/changelog) list
        what changed.
      </Markdown>
    ),
  }),

  "syntax-highlight": definePlayground({
    controls: [
      {
        type: "select",
        name: "variant",
        label: "Variant",
        options: ["default", "well", "plain"],
        defaultValue: "default",
      },
      {
        type: "boolean",
        name: "header",
        label: "Header",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "showLineNumbers",
        label: "Line numbers",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "highlight",
        label: "Highlight a line",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <SyntaxHighlight
        code={SAVE_BUTTON_CODE}
        filename="components/save-button.tsx"
        variant={props.variant}
        className="w-full max-w-2xl"
      >
        {values.header ? (
          <SyntaxHighlightHeader>
            <SyntaxHighlightIcon />
            <SyntaxHighlightTitle />
            <SyntaxHighlightCopy />
          </SyntaxHighlightHeader>
        ) : null}
        <SyntaxHighlightContent
          showLineNumbers={props.showLineNumbers}
          highlightLines={values.highlight ? [4] : undefined}
        />
      </SyntaxHighlight>
    ),
  }),

  "tool-call": definePlayground({
    controls: [
      {
        type: "select",
        name: "status",
        label: "Status",
        options: AGENT_STATUSES,
        defaultValue: "success",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "kind",
        label: "Kind",
        options: TOOL_CALL_KINDS,
        defaultValue: "terminal",
        isAlwaysWritten: true,
      },
    ],
    render: (props, values) => (
      <ToolCall
        status={values.status}
        kind={props.kind}
        title={TEST_RUN_TITLES[values.status]}
        tool="bun test"
        result={
          values.status === "success"
            ? "12 pass"
            : values.status === "error"
              ? "Exit 1"
              : undefined
        }
        className="w-full max-w-xl"
      />
    ),
  }),

  reasoning: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "streaming",
        label: "Streaming",
        defaultValue: false,
      },
      {
        type: "select",
        name: "visibility",
        label: "Visibility",
        options: ["full", "summary", "hidden"],
        defaultValue: "full",
      },
      {
        type: "boolean",
        name: "defaultOpen",
        label: "Open",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Reasoning
        key={`${values.streaming}-${values.defaultOpen}`}
        streaming={props.streaming}
        duration={values.streaming ? undefined : 12000}
        visibility={props.visibility}
        defaultOpen={props.defaultOpen}
        className="w-full max-w-md"
      >
        <ReasoningTrigger />
        <ReasoningContent>
          The failing test mocks the clock, but the retry waits on a real timer.
          Moving the wait behind the injected clock keeps the test fast and
          fixes the flake.
        </ReasoningContent>
      </Reasoning>
    ),
  }),

  "todo-list": definePlayground({
    controls: [
      {
        type: "number",
        name: "done",
        label: "Done",
        min: 0,
        max: 4,
        step: 1,
        defaultValue: 2,
      },
      {
        type: "boolean",
        name: "planning",
        label: "Planning",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "stopped",
        label: "Stopped",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <TodoList
        items={PLAN.map((task, index) => ({
          ...task,
          status:
            index < values.done
              ? "completed"
              : index === values.done
                ? values.stopped
                  ? "cancelled"
                  : "in_progress"
                : "pending",
        }))}
        planning={props.planning}
        stopped={props.stopped}
        className="w-full max-w-md"
      />
    ),
  }),

  "tool-approval": definePlayground({
    controls: [
      {
        type: "select",
        name: "status",
        label: "Status",
        options: [
          "pending",
          "approving",
          "approved",
          "denied",
          "expired",
          "error",
        ],
        defaultValue: "pending",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "risk",
        label: "Risk",
        options: ["default", "high"],
        defaultValue: "default",
      },
    ],
    render: (props, values) => (
      <ToolApproval
        status={values.status}
        risk={props.risk}
        tool="terminal.run"
        decision={values.status === "approved" ? { kind: "once" } : undefined}
        onApprove={withCode("() => approve()", () => {})}
        onAlwaysAllow={withCode("(scope) => alwaysAllow(scope)", () => {})}
        onDeny={withCode("() => deny()", () => {})}
        className="w-full max-w-lg"
      >
        <ToolApprovalDescription>
          Runs the project test suite. It can read files and start processes.
        </ToolApprovalDescription>
        <ToolApprovalDetails>
          <ToolApprovalParameter label="Command">
            <ToolApprovalCode code="bun test --reporter=dot" />
          </ToolApprovalParameter>
          <ToolApprovalParameter label="Directory">
            ~/dev/acme
          </ToolApprovalParameter>
        </ToolApprovalDetails>
      </ToolApproval>
    ),
  }),

  "code-editor": definePlayground({
    controls: [
      {
        type: "boolean",
        name: "minimap",
        label: "Minimap",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "details",
        label: "Caret, indent and line endings",
        defaultValue: false,
      },
      {
        type: "select",
        name: "lineNumbers",
        label: "Line numbers",
        options: ["on", "off", "relative", "interval"],
        defaultValue: "on",
      },
      {
        type: "select",
        name: "wordWrap",
        label: "Word wrap",
        options: ["off", "on", "wordWrapColumn", "bounded"],
        defaultValue: "off",
      },
      {
        type: "select",
        name: "lineHighlight",
        label: "Current line",
        options: ["none", "gutter", "line", "all"],
        defaultValue: "line",
      },
      {
        type: "select",
        name: "whitespace",
        label: "Whitespace",
        options: ["none", "boundary", "selection", "trailing", "all"],
        defaultValue: "selection",
      },
      {
        type: "boolean",
        name: "indentGuides",
        label: "Indent guides",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "bracketPairColors",
        label: "Bracket colors",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "folding",
        label: "Folding",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "stickyScroll",
        label: "Sticky scroll",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "changes",
        label: "Changed lines",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "readOnly",
        label: "Read only",
        defaultValue: false,
      },
    ],
    render: (props, { details, changes }) => {
      const { readOnly, details: _details, changes: _changes, ...all } = props
      const settings = Object.fromEntries(
        Object.entries(all).filter(([, value]) => value !== undefined)
      )
      return (
        <CodeEditor
          value={variable<string>("code")}
          onValueChange={variable<(value: string) => void>("setCode")}
          original={changes ? variable<string>("saved") : undefined}
          filename="sync-invoices.ts"
          settings={Object.keys(settings).length > 0 ? settings : undefined}
          readOnly={readOnly}
          className="h-96 w-full"
        >
          <CodeEditorContent aria-label="sync-invoices.ts">
            <CodeEditorFind />
          </CodeEditorContent>
          <CodeEditorStatus
            items={
              details
                ? ["caret", "indent", "lineEnding", "language"]
                : undefined
            }
          />
        </CodeEditor>
      )
    },
    stage: (example, { changes }) =>
      React.cloneElement(
        example as React.ReactElement<codeEditor.CodeEditorProps>,
        {
          value: undefined,
          onValueChange: undefined,
          defaultValue: SYNC_CODE,
          original: changes ? SYNC_CODE_SAVED : undefined,
        }
      ),
  }),

  "file-diff": definePlayground({
    controls: [
      {
        type: "select",
        name: "status",
        label: "Status",
        options: ["streaming", "complete", "error"],
        defaultValue: "complete",
      },
      {
        type: "select",
        name: "view",
        label: "View",
        options: ["unified", "split"],
        defaultValue: "unified",
      },
    ],
    render: (props, values) => (
      <FileDiff
        patch={RUNNER_PATCH}
        status={props.status}
        view={props.view}
        error={
          values.status === "error"
            ? "The file changed since the agent read it."
            : undefined
        }
        collapseOnComplete={false}
        className="w-full max-w-3xl"
      />
    ),
  }),

  "context-window": definePlayground({
    controls: [
      {
        type: "number",
        name: "conversation",
        label: "Conversation",
        min: 0,
        max: 180000,
        step: 5000,
        defaultValue: 65000,
      },
      {
        type: "boolean",
        name: "loading",
        label: "Loading",
        defaultValue: false,
      },
      {
        type: "boolean",
        name: "compacting",
        label: "Compacting",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <ContextWindow
        model="claude-opus-5-5"
        limit={200000}
        categories={[
          { id: "system", label: "System prompt", tokens: 3100 },
          { id: "tools", label: "Tools", tokens: 9600 },
          { id: "files", label: "Files", tokens: 31500 },
          {
            id: "conversation",
            label: "Conversation",
            tokens: values.conversation,
          },
        ]}
        loading={props.loading}
        compacting={props.compacting}
        onCompact={withCode("() => compact()", () => {})}
        className="w-full max-w-80"
      />
    ),
  }),

  "image-generation": definePlayground({
    controls: [
      {
        type: "select",
        name: "status",
        label: "Status",
        options: [
          "queued",
          "generating",
          "refining",
          "complete",
          "error",
          "cancelled",
        ],
        defaultValue: "generating",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "size",
        label: "Size",
        options: ["compact", "fluid"],
        defaultValue: "compact",
      },
    ],
    render: (props, values) => (
      <ImageGeneration
        status={values.status}
        size={props.size}
        prompt="A quiet mountain landscape at sunrise"
        width={1024}
        height={1024}
        progress={values.status === "generating" ? 0.42 : undefined}
        className={values.size === "fluid" ? "max-w-md" : undefined}
      >
        <ImageGenerationMedia
          src={values.status === "complete" ? LANDSCAPE_SRC : undefined}
          preview={
            values.status === "refining"
              ? "https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=32&q=30&auto=format&fit=crop"
              : undefined
          }
          error={
            values.status === "error"
              ? "The prompt was flagged by the provider's safety filter."
              : undefined
          }
        />
        <ImageGenerationStatus />
      </ImageGeneration>
    ),
  }),

  // Advanced

  "text-motion": definePlayground({
    controls: [
      {
        type: "select",
        name: "effect",
        label: "Effect",
        options: [...TEXT_MOTION_LAYERS, "type"],
        defaultValue: "blur",
        isAlwaysWritten: true,
      },
      {
        type: "select",
        name: "by",
        label: "By",
        options: ["character", "word", "line"],
        defaultValue: "word",
      },
      {
        type: "select",
        name: "loop",
        label: "Loop",
        options: ["none", "shimmer", "wave"],
        defaultValue: "none",
      },
    ],
    render: (props, values) => (
      <TextMotion
        // Any change plays the text again.
        key={JSON.stringify(values)}
        effect={props.effect}
        by={props.by}
        loop={values.loop === "none" ? undefined : values.loop}
      >
        Interfaces that move with intent
      </TextMotion>
    ),
    stage: (example) => (
      <p className="max-w-md text-center text-[28px] leading-[1.15] font-semibold tracking-[-0.02em] text-balance">
        {example}
      </p>
    ),
  }),

  editor: definePlayground({
    controls: [
      {
        type: "boolean",
        name: "toolbar",
        label: "Toolbar",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "footer",
        label: "Word count",
        defaultValue: true,
      },
      {
        type: "boolean",
        name: "readOnly",
        label: "Read only",
        defaultValue: false,
      },
    ],
    render: (props, values) => (
      <Editor
        key={String(values.readOnly)}
        defaultValue={LAUNCH_NOTES}
        readOnly={props.readOnly}
        className="w-full max-w-xl"
      >
        {values.toolbar ? <EditorToolbar /> : null}
        <EditorContent className="max-h-80 overflow-y-auto" />
        {values.footer ? (
          <EditorFooter>
            <EditorWordCount />
          </EditorFooter>
        ) : null}
      </Editor>
    ),
  }),

  "morph-island": definePlayground({
    controls: [
      {
        type: "select",
        name: "value",
        label: "State",
        options: ["idle", "timer", "upload", "call"],
        defaultValue: "timer",
        isAlwaysWritten: true,
      },
    ],
    render: (_props, values) => (
      <MorphIsland value={values.value}>
        <MorphIslandContent value="idle" />
        <MorphIslandContent value="timer" className="w-56 justify-between">
          <span className="flex items-center gap-2 font-medium text-warning-text">
            <TimerIcon />
            Focus
          </span>
          <span className="font-semibold text-warning-text tabular-nums">
            24:59
          </span>
        </MorphIslandContent>
        <MorphIslandContent value="upload" className="w-72">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-medium">Uploading</span>
            <span className="text-xs text-muted-foreground">
              motion-kit.zip
            </span>
          </span>
          <span className="font-semibold text-success-text tabular-nums">
            64%
          </span>
        </MorphIslandContent>
        <MorphIslandContent value="call" className="w-80 py-4">
          <Avatar alt="Maya Collins" className="size-12" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">Maya Collins</span>
            <span className="text-xs text-muted-foreground">Incoming call</span>
          </span>
          <Button
            variant="secondary"
            size="icon-lg"
            className="rounded-full"
            aria-label="Decline"
          >
            <XIcon />
          </Button>
          <Button
            size="icon-lg"
            className="rounded-full bg-success text-success-foreground hover:bg-success-hover"
            aria-label="Accept"
          >
            <PhoneIcon />
          </Button>
        </MorphIslandContent>
      </MorphIsland>
    ),
  }),
}

/**
 * Select options that aren't a value of the prop itself, or values the
 * playground leaves out on purpose. The playgrounds test reads it.
 */
export const OPTION_EXCEPTIONS: Record<string, Record<string, string[]>> = {
  // Icon sizes come from the Icon control.
  button: { size: ["icon", "icon-xs", "icon-sm", "icon-lg"] },
  // `line` is a legacy alias of `default`.
  tabs: { variant: ["line"] },
  text: { weight: ["auto"] },
  // Block addons sit above or below a textarea, not beside an icon.
  "input-group": { align: ["block-start", "block-end"] },
  toast: { type: ["none"] },
  "text-motion": { loop: ["none"] },
  // Neutral leaves `color` unset.
  folder: { color: ["neutral"] },
  // Auto follows the locale.
  "time-input": { hourCycle: ["auto"] },
  // Any leaves `accept` unset.
  "file-upload": { accept: ["any"] },
  // None leaves `fade` off; fade is `true`.
  "scroll-area": { fade: ["none", "fade"] },
}

export type PlaygroundCode = {
  /** The example's JSX alone, what "Copy code" copies. */
  jsx: string
  /** The whole example file, imports included. */
  file: string
}

/** A playground's example at these values, as JSX and as a file. */
export function getPlaygroundCode(
  slug: string,
  playground: Playground,
  values: PlaygroundValues,
  distribution: Distribution
): PlaygroundCode {
  const { jsx, imports } = writeJsx(
    playground.render(values),
    PLAYGROUND_EXPORTS
  )
  const uses = PLAYGROUND_USES[slug] ?? {}
  const merged: Record<string, string[]> = { ...imports }
  for (const [module, names] of Object.entries(uses)) {
    merged[module] = [...new Set([...(merged[module] ?? []), ...names])].sort()
  }
  const hooks = PLAYGROUND_HOOKS[slug]
  const file = formatExample({
    imports: sortImports(merged),
    name: getExampleFunctionName(slug),
    body: jsx,
    hooks: hooks?.lines,
    isClient: Boolean(hooks),
    distribution,
  })
  if (!hooks) return { jsx, file }
  // Packages outside the library go first, after "use client".
  const header = `"use client"\n\n`
  return {
    jsx,
    file: `${header}${hooks.imports.join("\n")}\n${file.slice(header.length)}`,
  }
}
