// The example's navigation: the docs sidebar's components (lib/component-explorer)
// with the same groups and reference pages, and the library's icons. The app
// adds what only it has: its native Icons screen.
import {
  AppWindowIcon,
  BoxesIcon,
  BoxIcon,
  ChartColumnIcon,
  HomeIcon,
  LayersIcon,
  NewspaperIcon,
  PanelLeftIcon,
  SparklesIcon,
  TextCursorInputIcon,
  ZapIcon,
} from "@fabricator-ui/icons-react-native"

import { getExplorerNavGroups } from "@/lib/component-explorer"
import type { AppNavGroup, AppNavIcon } from "@/registry/native/ui/app-nav"

import {
  getExplorerComponents,
  getExplorerDemoNames,
} from "./components/component-model"
import { getExplorerReferences } from "./components/reference-model"
import { getMobilePages } from "./nav-model"

export const WORKSPACES = [
  { id: "acme", name: "Acme Inc", description: "Enterprise" },
  { id: "studio", name: "Fabricator Studio", description: "Pro" },
  { id: "lab", name: "Side Lab", description: "Free" },
]

export const USER = { name: "Gabs Fabricator", email: "gabs@fabricator.dev" }

export const EXPLORER_COMPONENTS = getExplorerComponents(getExplorerDemoNames())

const EXPLORER_ICONS = {
  overview: HomeIcon,
  groups: {
    Basics: BoxIcon,
    "App Shell": AppWindowIcon,
    Forms: TextCursorInputIcon,
    Overlays: LayersIcon,
    Structure: PanelLeftIcon,
    Content: NewspaperIcon,
    Charts: ChartColumnIcon,
    Chat: SparklesIcon,
    Advanced: ZapIcon,
  },
}

// App Shell's parts and the Advanced references, nested as the docs sidebar does.
const REFERENCES = getExplorerReferences<AppNavIcon>()

const APP_PAGES = getMobilePages<AppNavIcon>({
  components: BoxesIcon,
  icons: SparklesIcon,
})

export function getNavGroups({
  reorderable,
}: {
  reorderable: boolean
}): [AppNavGroup, AppNavGroup] {
  return getExplorerNavGroups<AppNavIcon>(EXPLORER_COMPONENTS, EXPLORER_ICONS, {
    reorderable,
    pages: APP_PAGES,
    referencesByComponent: REFERENCES,
  })
}

/** The component groups' rows, each holding its components. */
export const GROUP_ROWS = getNavGroups({ reorderable: false })[1].items
