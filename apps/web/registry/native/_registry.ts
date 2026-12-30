import { type Registry } from "@fabricator-ui/setup/schema"

import { blockItems } from "./items/blocks"
import { chartItems } from "./items/charts"
import { contentItems } from "./items/content"
import { dataItems } from "./items/data"
import { formItems } from "./items/forms"
import { foundationItems } from "./items/foundation"
import { navigationItems } from "./items/navigation"
import { overlayItems } from "./items/overlays"
import { screenBlockItems } from "./items/screen-blocks"

// Item declarations for React Native. Names match the website's items, so
// `@fabricator/button` installs the right one for the project's registry URL.
export const nativeItems: Registry["items"] = [
  ...foundationItems,
  ...contentItems,
  ...formItems,
  ...dataItems,
  ...chartItems,
  ...overlayItems,
  ...navigationItems,
  ...blockItems,
  ...screenBlockItems,
]
