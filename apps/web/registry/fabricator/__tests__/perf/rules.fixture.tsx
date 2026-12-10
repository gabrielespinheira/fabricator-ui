import * as React from "react"
import * as appNav from "@/examples/base/app-nav-demo"
import * as appShellDesktop from "@/examples/base/app-shell-desktop"
import * as avatarGroupCount from "@/examples/base/avatar-group-count"
import * as avatarGroupCountIcon from "@/examples/base/avatar-group-count-icon"
import * as buttonGroupSelect from "@/examples/base/button-group-select"
import * as cardLink from "@/examples/base/card-link"
import * as fieldCheckbox from "@/examples/base/field-checkbox"
import * as fieldChoiceCard from "@/examples/base/field-choice-card"
import * as fieldRadio from "@/examples/base/field-radio"
import * as fieldResponsive from "@/examples/base/field-responsive"
import * as fieldSwitch from "@/examples/base/field-switch"
import * as inputGroupBlockEnd from "@/examples/base/input-group-block-end"
import * as inputGroupBlockStart from "@/examples/base/input-group-block-start"
import * as inputGroupCustom from "@/examples/base/input-group-custom"
import * as inputGroupDemo from "@/examples/base/input-group-demo"
import * as inputGroupInlineEnd from "@/examples/base/input-group-inline-end"
import * as inputGroupInlineStart from "@/examples/base/input-group-inline-start"
import * as inputGroupSizes from "@/examples/base/input-group-sizes"
import * as inputGroupWithAddons from "@/examples/base/input-group-with-addons"
import * as multiSelect from "@/examples/base/multi-select-demo"
import * as numberField from "@/examples/base/number-field-demo"
import * as numberFieldSizes from "@/examples/base/number-field-sizes"
import * as numberFieldSteppersEnd from "@/examples/base/number-field-steppers-end"
import * as sidebarMenu from "@/examples/base/sidebar-menu"
import * as tabStrip from "@/examples/base/tab-strip-demo"

import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardLink,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import * as tooltip from "@/registry/bases/__base__/ui/tooltip"

import { mountFixture } from "./mount"

// React Aria's tooltips take no provider.
const TooltipProvider =
  "TooltipProvider" in tooltip ? tooltip.TooltipProvider : React.Fragment

function isComponent(value: unknown): value is React.ComponentType {
  return typeof value === "function"
}

function createScene(...modules: Record<string, unknown>[]) {
  const demos = modules.flatMap((module) => {
    const values: unknown[] = Object.values(module)
    const Demo = values.find(isComponent)
    return Demo ? [Demo] : []
  })
  return function Scene() {
    return (
      <TooltipProvider>
        {demos.map((Demo, index) => (
          <section key={index}>
            <Demo />
          </section>
        ))}
      </TooltipProvider>
    )
  }
}

// Every kind of control the linked card lifts above its cover, in a linked
// card, in a card without a link, and in a card inside a linked one.
function CardControls({ children }: { children?: React.ReactNode }) {
  return (
    <>
      <CardContent>
        <button type="button">Button</button>
        <a href="#record">Link</a>
        <label>
          Label <input defaultValue="Input" />
        </label>
        <span role="switch" aria-checked="false" tabIndex={0}>
          Switch
        </span>
        <div tabIndex={0}>Focusable</div>
        <button type="button" className="absolute end-2 top-2 z-10">
          Placed
        </button>
        <p>Text</p>
        {children}
      </CardContent>
      <CardFooter>
        <button type="button">Button</button>
        <a href="#record">Link</a>
        <div tabIndex={0}>Focusable</div>
        <input defaultValue="Input" />
      </CardFooter>
    </>
  )
}

function Cards() {
  return (
    <section className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>
            <CardLink href="#record">Linked</CardLink>
          </CardTitle>
        </CardHeader>
        <CardControls>
          <Card>
            <CardHeader>
              <CardTitle>Inside a linked card</CardTitle>
            </CardHeader>
            <CardControls />
          </Card>
        </CardControls>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>No link</CardTitle>
        </CardHeader>
        <CardControls />
      </Card>
    </section>
  )
}

const CardLinkScene = createScene(cardLink)

mountFixture({
  card: () => (
    <>
      <CardLinkScene />
      <Cards />
    </>
  ),
  tabs: createScene(tabStrip),
  nav: createScene(appNav),
  avatars: createScene(avatarGroupCount, avatarGroupCountIcon),
  group: createScene(buttonGroupSelect),
  number: createScene(numberField, numberFieldSizes, numberFieldSteppersEnd),
  multi: createScene(multiSelect),
  field: createScene(
    fieldCheckbox,
    fieldRadio,
    fieldSwitch,
    fieldChoiceCard,
    fieldResponsive
  ),
  sidebar: createScene(sidebarMenu),
  inputs: createScene(
    inputGroupDemo,
    inputGroupBlockEnd,
    inputGroupBlockStart,
    inputGroupInlineEnd,
    inputGroupInlineStart,
    inputGroupCustom,
    inputGroupSizes,
    inputGroupWithAddons
  ),
  window: createScene(appShellDesktop),
})
