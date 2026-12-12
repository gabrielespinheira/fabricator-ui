import { getGroupNavId } from "./component-explorer"
import { COMPONENT_GROUPS } from "./component-groups"
import {
  AppWindowIcon,
  BoxIcon,
  ChartColumnIcon,
  HomeIcon,
  PanelLeftIcon,
  SparklesIcon,
  TextCursorInputIcon,
  ZapIcon,
} from "./site-icons"

export const EXPLORER_ICONS = {
  overview: HomeIcon,
  groups: {
    Basics: BoxIcon,
    "App Shell": AppWindowIcon,
    Layout: PanelLeftIcon,
    Forms: TextCursorInputIcon,
    Charts: ChartColumnIcon,
    AI: SparklesIcon,
    Advanced: ZapIcon,
  },
}

const DOCS_NAV_ICONS = new Map([
  ["overview", EXPLORER_ICONS.overview],
  ...COMPONENT_GROUPS.map(
    (group) => [getGroupNavId(group), EXPLORER_ICONS.groups[group]] as const
  ),
])

/** The icon of a docs sidebar item, by its nav id. */
export function getDocsNavIcon(id: string) {
  return DOCS_NAV_ICONS.get(id)
}
