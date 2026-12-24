import * as React from "react"
import { CompositeGroup } from "@/examples/base/composite-group"
import { CompositeIcon } from "@/examples/base/composite-icon"
import { getAutoStrokeWidth } from "@fabricator-ui/icons"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"

import {
  compositeSections,
  getCompositePath,
  getCompositeTitle,
} from "@/lib/composite"
import { Float, Surface } from "@/styles/base-fabricator/lib/composite"
import CompositePage from "@/app/(app)/composite/page"

import { readLesson } from "./lesson"
import { LessonControls } from "./lesson-controls"
import { Playground } from "./playground"

vi.mock("next/navigation", () => ({
  usePathname: () => "/composite",
  useSearchParams: () => new URLSearchParams(),
}))

it("shows the current shape as the only selected tab", () => {
  const html = renderToStaticMarkup(
    <LessonControls
      stacked
      options={{ shape: ["rounded", "squircle", "pill"] }}
      values={{ shape: "squircle" }}
      onChange={vi.fn()}
    />
  )
  expect(html).toContain('role="tablist"')
  expect(html).toContain('aria-label="Shape"')
  expect(html.match(/role="tab"/g)).toHaveLength(3)
  expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
  expect(html).toMatch(/aria-selected="true"[^>]*>(?:<span[^>]*>)?Squircle/)
})

it("shows each primitive and Trait as an addressable live lesson before the examples", async () => {
  const html = renderToStaticMarkup(await CompositePage())
  const items = [...compositeSections[0].items, ...compositeSections[1].items]
  expect(
    html.match(/data-composite-preview="/g)?.length
  ).toBeGreaterThanOrEqual(items.length)
  let previous = -1
  for (const id of items) {
    const offset = html.indexOf('id="' + id + '"')
    expect(offset, id).toBeGreaterThan(previous)
    const section = html.slice(offset, html.indexOf("</section>", offset))
    expect(section).toContain(getCompositeTitle(id))
    expect(section).toContain('data-composite-preview="' + id + '"')
    expect(section).toContain('href="' + getCompositePath(id) + '"')
    expect(section).toContain("View code")
    expect(html).toContain('href="#' + id + '"')
    previous = offset
  }
  expect(html.indexOf('id="examples"')).toBeGreaterThan(previous)
})

it.each(compositeSections[2].items)(
  "opens %s with its preview first and the source collapsed below it",
  async (id) => {
    const html = renderToStaticMarkup(
      <Playground id={id} source={await readLesson(id)} />
    )
    const preview = html.indexOf('data-composite-preview="' + id + '"')
    expect(preview).toBeGreaterThan(-1)
    expect(html.indexOf("View code")).toBeGreaterThan(preview)
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('aria-label="Example source"')
  }
)

it("keeps the showcase frame on the page and exposes the new lesson controls", async () => {
  const page = renderToStaticMarkup(await CompositePage())
  const section = (id: string) =>
    page.split('id="' + id + '"')[1].split("</section>")[0]
  expect(section("surface")).not.toMatch(/<figure[^>]*bg-surface-2/)
  expect(section("surface")).toContain('aria-label="Invert"')
  expect(section("input")).toContain('aria-label="Type"')
  expect(section("motion")).toContain('aria-label="Effects"')
  expect(section("float")).toContain('aria-label="Relative to"')
})

it("keeps the parent theme when a centered Float resets its corner inset", () => {
  const html = renderToStaticMarkup(
    <Surface invert padding={3}>
      <Float placement="center" gap={8}>
        <Surface invert />
      </Float>
    </Surface>
  )
  const [, inner] = html.split('data-composite-theme="normal"')
  expect(inner).toContain("--composite-outer:0;")
  expect(inner).toContain("--composite-offset:0px")
})

it("links each grouped primitive to a panel without Tabs or pressed-button semantics", () => {
  const html = renderToStaticMarkup(<CompositeGroup initialTab="Code" />)
  expect(html).not.toContain('data-slot="tabs')
  expect(html).not.toContain("aria-pressed")
  expect(html.match(/role="tab"/g)).toHaveLength(3)
  expect(html.match(/role="tabpanel"/g)).toHaveLength(3)
  expect(html.match(/aria-selected="true"/g)).toHaveLength(1)
  for (const [, panel] of html.matchAll(/aria-controls="([^"]+)"/g))
    expect(html).toContain('id="' + panel + '"')
})

it.each([12, 16, 24, 32, 48])(
  "uses the icon optical stroke at %i px unless overridden",
  (size) => {
    const html = renderToStaticMarkup(<CompositeIcon size={size} />)
    expect(html).toContain(
      'stroke-width="' + getAutoStrokeWidth(1.75, size) + '"'
    )
    const manual = renderToStaticMarkup(
      <CompositeIcon size={size} strokeWidth={1.25} />
    )
    expect(manual).toContain('stroke-width="1.25"')
  }
)
