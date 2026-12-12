import { APP_SHELL_NAV_ID, getGroupNavId } from "./component-explorer"
import { COMPONENT_GROUPS } from "./component-groups"
import { compositeRoot } from "./composite"
import {
  AppWindowIcon,
  BoxIcon,
  ChartColumnIcon,
  HomeIcon,
  LayersIcon,
  NewspaperIcon,
  PanelLeftIcon,
  SparklesIcon,
  TextCursorInputIcon,
  ToyBrickIcon,
  ZapIcon,
} from "./site-icons"

export const EXPLORER_ICONS = {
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

const DOCS_NAV_ICONS = new Map([
  [compositeRoot, ToyBrickIcon],
  ["composite-primitives", BoxIcon],
  ["composite-traits", ZapIcon],
  ["composite-examples", LayersIcon],
  ["overview", EXPLORER_ICONS.overview],
  ...COMPONENT_GROUPS.map(
    (group) => [getGroupNavId(group), EXPLORER_ICONS.groups[group]] as const
  ),
  [APP_SHELL_NAV_ID, EXPLORER_ICONS.groups["App Shell"]],
])

/** The icon of a docs sidebar item, by its nav id. */
export function getDocsNavIcon(id: string) {
  return DOCS_NAV_ICONS.get(id)
}
