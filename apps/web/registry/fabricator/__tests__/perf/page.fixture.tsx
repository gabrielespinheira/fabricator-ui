import * as React from "react"
import * as demo0 from "@/examples/base/accordion-demo"
import * as demo1 from "@/examples/base/ai-sdk-helper-demo"
import * as demo2 from "@/examples/base/alert-demo"
import * as demo3 from "@/examples/base/alert-dialog-demo"
import { AppShellWorkbench } from "@/examples/base/app-shell-workbench"
import * as demo4 from "@/examples/base/aspect-ratio-demo"
import * as demo5 from "@/examples/base/avatar-demo"
import * as demo6 from "@/examples/base/badge-demo"
import * as demo7 from "@/examples/base/bottom-nav-demo"
import * as demo8 from "@/examples/base/breadcrumb-demo"
import * as demo9 from "@/examples/base/bubble-demo"
import * as demo10 from "@/examples/base/bubble-group-demo"
import * as demo11 from "@/examples/base/button-demo"
import * as demo12 from "@/examples/base/button-group-demo"
import * as demo13 from "@/examples/base/calendar-demo"
import * as demo14 from "@/examples/base/card-demo"
import * as demo15 from "@/examples/base/carousel-demo"
import * as demo16 from "@/examples/base/checkbox-demo"
import * as demo17 from "@/examples/base/citation-demo"
import * as demo18 from "@/examples/base/collapsible-demo"
import * as demo19 from "@/examples/base/color-picker-demo"
import * as demo20 from "@/examples/base/combobox-demo"
import * as demo21 from "@/examples/base/command-demo"
import * as demo22 from "@/examples/base/context-menu-demo"
import * as demo23 from "@/examples/base/date-picker-demo"
import * as demo24 from "@/examples/base/delta-demo"
import * as demo25 from "@/examples/base/device-demo"
import * as demo26 from "@/examples/base/dialog-demo"
import * as demo27 from "@/examples/base/drawer-demo"
import * as demo28 from "@/examples/base/dropdown-menu-demo"
import * as demo29 from "@/examples/base/editor-demo"
import * as demo30 from "@/examples/base/empty-demo"
import * as demo31 from "@/examples/base/field-demo"
import * as demo32 from "@/examples/base/file-tree-demo"
import * as demo33 from "@/examples/base/file-upload-demo"
import * as demo34 from "@/examples/base/folder-demo"
import * as demo35 from "@/examples/base/hold-button-demo"
import * as demo36 from "@/examples/base/hover-card-demo"
import * as demo37 from "@/examples/base/image-compare-demo"
import * as demo38 from "@/examples/base/input-demo"
import * as demo39 from "@/examples/base/input-group-demo"
import * as demo40 from "@/examples/base/input-otp-demo"
import * as demo41 from "@/examples/base/item-demo"
import * as demo42 from "@/examples/base/kbd-demo"
import * as demo43 from "@/examples/base/label-demo"
import * as demo44 from "@/examples/base/markdown-demo"
import * as demo45 from "@/examples/base/message-actions-demo"
import * as demo46 from "@/examples/base/message-demo"
import * as demo47 from "@/examples/base/message-scroller-demo"
import * as demo48 from "@/examples/base/model-picker-demo"
import * as demo49 from "@/examples/base/multi-select-demo"
import * as demo50 from "@/examples/base/native-select-demo"
import * as demo51 from "@/examples/base/navigation-menu-demo"
import * as demo52 from "@/examples/base/number-field-demo"
import * as demo53 from "@/examples/base/pagination-demo"
import * as demo54 from "@/examples/base/password-strength-demo"
import * as demo55 from "@/examples/base/popover-demo"
import * as demo56 from "@/examples/base/preview-rail-demo"
import * as demo57 from "@/examples/base/questionnaire-demo"
import * as demo58 from "@/examples/base/radio-group-demo"
import * as demo59 from "@/examples/base/rating-demo"
import * as demo60 from "@/examples/base/resizable-demo"
import * as demo61 from "@/examples/base/scroll-area-demo"
import * as demo62 from "@/examples/base/scroll-area-horizontal-demo"
import * as demo63 from "@/examples/base/scroll-fade-demo"
import * as demo64 from "@/examples/base/segmented-meter-demo"
import * as demo65 from "@/examples/base/select-demo"
import * as demo66 from "@/examples/base/separator-demo"
import * as demo67 from "@/examples/base/sheet-demo"
import * as demo68 from "@/examples/base/shimmer-demo"
import * as demo69 from "@/examples/base/slider-demo"
import * as demo70 from "@/examples/base/stepper-demo"
import * as demo71 from "@/examples/base/switch-demo"
import * as demo72 from "@/examples/base/syntax-highlight-demo"
import * as demo73 from "@/examples/base/table-demo"
import * as demo74 from "@/examples/base/tabs-demo"
import * as demo75 from "@/examples/base/tanstack-ai-helper-demo"
import * as demo76 from "@/examples/base/textarea-demo"
import * as demo77 from "@/examples/base/theme-toggle-demo"
import * as demo78 from "@/examples/base/time-input-demo"
import * as demo79 from "@/examples/base/toast-demo"
import * as demo80 from "@/examples/base/toggle-demo"
import * as demo81 from "@/examples/base/toggle-group-demo"
import * as demo82 from "@/examples/base/toolbar-demo"
import * as demo83 from "@/examples/base/tooltip-demo"
import * as demo84 from "@/examples/base/typography-demo"
import * as demo85 from "@/examples/base/user-menu-demo"
import { createPortal } from "react-dom"

import * as tooltip from "@/registry/bases/__base__/ui/tooltip"

import { mountFixture } from "./mount"

// A whole app on one page: the docs' workbench shell with every component's
// docs demo in its content. What an insert, a hover or a token costs here is
// what it costs in a product, where no component has the page to itself.
// Left out: demos that animate or tick at rest, which would count as
// restyles, and the ones that are a shell or a page-sized engine of their own.
const modules = [
  demo0,
  demo1,
  demo2,
  demo3,
  demo4,
  demo5,
  demo6,
  demo7,
  demo8,
  demo9,
  demo10,
  demo11,
  demo12,
  demo13,
  demo14,
  demo15,
  demo16,
  demo17,
  demo18,
  demo19,
  demo20,
  demo21,
  demo22,
  demo23,
  demo24,
  demo25,
  demo26,
  demo27,
  demo28,
  demo29,
  demo30,
  demo31,
  demo32,
  demo33,
  demo34,
  demo35,
  demo36,
  demo37,
  demo38,
  demo39,
  demo40,
  demo41,
  demo42,
  demo43,
  demo44,
  demo45,
  demo46,
  demo47,
  demo48,
  demo49,
  demo50,
  demo51,
  demo52,
  demo53,
  demo54,
  demo55,
  demo56,
  demo57,
  demo58,
  demo59,
  demo60,
  demo61,
  demo62,
  demo63,
  demo64,
  demo65,
  demo66,
  demo67,
  demo68,
  demo69,
  demo70,
  demo71,
  demo72,
  demo73,
  demo74,
  demo75,
  demo76,
  demo77,
  demo78,
  demo79,
  demo80,
  demo81,
  demo82,
  demo83,
  demo84,
  demo85,
]

const TooltipProvider =
  "TooltipProvider" in tooltip ? tooltip.TooltipProvider : React.Fragment

function isComponent(value: unknown): value is React.ComponentType {
  return typeof value === "function"
}

const demos = modules.flatMap((module) => {
  const values: unknown[] = Object.values(module)
  const Demo = values.find(isComponent)
  return Demo ? [Demo] : []
})

function Page() {
  const [content, setContent] = React.useState<Element | null>(null)
  React.useEffect(() => {
    setContent(document.querySelector("[data-slot=app-shell-content]"))
  }, [])
  return (
    <TooltipProvider>
      <AppShellWorkbench />
      {content &&
        createPortal(
          <div data-perf="feed">
            {demos.map((Demo, index) => (
              <section key={index}>
                <Demo />
              </section>
            ))}
          </div>,
          content
        )}
    </TooltipProvider>
  )
}

mountFixture({ page: () => <Page /> })
