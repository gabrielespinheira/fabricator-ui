import * as React from "react"
import { AppShellWorkbench } from "@/examples/base/app-shell-workbench"

import { mountFixture } from "./mount"

// The docs' workbench: a sidebar, a header with actions, tabs, two panels and
// a status bar around the page.
mountFixture({ shell: () => <AppShellWorkbench /> })
