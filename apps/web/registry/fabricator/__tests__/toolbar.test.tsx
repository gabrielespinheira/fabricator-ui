import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import * as AriaToolbar from "@/registry/fabricator/aria/ui/toolbar"
import * as BaseToolbar from "@/registry/fabricator/base/ui/toolbar"
import * as RadixToolbar from "@/registry/fabricator/radix/ui/toolbar"

const EXPORTS = [
  "Toolbar",
  "ToolbarButton",
  "ToolbarGroup",
  "ToolbarInput",
  "ToolbarLink",
  "ToolbarSeparator",
  "ToolbarToggleGroup",
  "ToolbarToggleItem",
  "toolbarButtonVariants",
  "toolbarVariants",
]

const BASES = [
  ["base", BaseToolbar],
  ["radix", RadixToolbar],
  ["aria", AriaToolbar],
] as const

type Parts = typeof BaseToolbar | typeof RadixToolbar | typeof AriaToolbar

function renderFormatting(
  parts: Parts,
  props: {
    orientation?: "horizontal" | "vertical"
    variant?: "default" | "ghost" | "inverted"
    size?: "sm" | "default" | "lg"
    multiple?: boolean
    defaultValue?: string[]
  } = {}
) {
  const {
    Toolbar,
    ToolbarButton,
    ToolbarGroup,
    ToolbarSeparator,
    ToolbarToggleGroup,
    ToolbarToggleItem,
  } = parts
  const { multiple = true, defaultValue = ["bold"], ...toolbar } = props
  return renderToStaticMarkup(
    <Toolbar aria-label="Formatting" {...toolbar}>
      <ToolbarGroup>
        <ToolbarButton size="icon" aria-label="Comment">
          <svg />
        </ToolbarButton>
        <ToolbarButton>
          <svg data-icon="inline-start" />
          Edit
        </ToolbarButton>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarToggleGroup
        aria-label="Text style"
        multiple={multiple}
        defaultValue={defaultValue}
      >
        <ToolbarToggleItem value="bold" size="icon" aria-label="Bold">
          <svg />
        </ToolbarToggleItem>
        <ToolbarToggleItem value="italic" size="icon" aria-label="Italic">
          <svg />
        </ToolbarToggleItem>
      </ToolbarToggleGroup>
    </Toolbar>
  )
}

function getTag(html: string, slot: string) {
  return html.match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`))?.[0] ?? ""
}

function getTags(html: string, slot: string) {
  return html.match(new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`, "g")) ?? []
}

describe.each(BASES)("Toolbar on %s", (_base, parts) => {
  it("exports the same parts as the other bases", () => {
    expect(Object.keys(parts).sort()).toEqual([...EXPORTS].sort())
  })

  it("is a labelled toolbar along its orientation", () => {
    const toolbar = getTag(renderFormatting(parts), "toolbar")
    expect(toolbar).toContain('role="toolbar"')
    expect(toolbar).toContain('aria-label="Formatting"')
    expect(toolbar).toContain('aria-orientation="horizontal"')
    expect(toolbar).toContain('data-orientation="horizontal"')

    const vertical = getTag(
      renderFormatting(parts, { orientation: "vertical" }),
      "toolbar"
    )
    expect(vertical).toContain('aria-orientation="vertical"')
    expect(vertical).toContain('data-orientation="vertical"')
  })

  it("marks its variant and size for the style map", () => {
    const toolbar = getTag(
      renderFormatting(parts, { variant: "inverted", size: "sm" }),
      "toolbar"
    )
    expect(toolbar).toContain('data-variant="inverted"')
    expect(toolbar).toContain('data-size="sm"')
    expect(toolbar).toContain("cn-toolbar-variant-inverted")
    expect(toolbar).toContain("cn-toolbar-size-sm")
  })

  it("defaults to the raised surface at the region's density", () => {
    const toolbar = getTag(renderFormatting(parts), "toolbar")
    expect(toolbar).toContain('data-variant="default"')
    expect(toolbar).toContain('data-size="default"')
  })

  it("runs its separators across the toolbar", () => {
    const across = getTag(renderFormatting(parts), "toolbar-separator")
    expect(across).toContain('role="separator"')
    expect(across).toContain('aria-orientation="vertical"')
    expect(across).toContain('data-orientation="vertical"')

    const along = getTag(
      renderFormatting(parts, { orientation: "vertical" }),
      "toolbar-separator"
    )
    expect(along).toContain('data-orientation="horizontal"')
  })

  it("sizes buttons with a label or as a square icon", () => {
    const [icon, labelled] = getTags(renderFormatting(parts), "toolbar-button")
    expect(icon).toContain('data-size="icon"')
    expect(icon).toContain("cn-toolbar-button-size-icon")
    expect(icon).toContain('aria-label="Comment"')
    expect(labelled).toContain('data-size="default"')
    expect(labelled).toContain("cn-toolbar-button-size-default")
  })

  it("groups its items", () => {
    expect(getTag(renderFormatting(parts), "toolbar-group")).toContain(
      'role="group"'
    )
  })

  it("presses the toggle items in its value", () => {
    const html = renderFormatting(parts, { defaultValue: ["italic"] })
    const [bold, italic] = getTags(html, "toolbar-toggle-item")
    expect(italic).toMatch(/aria-(pressed|checked)="true"/)
    expect(bold).not.toMatch(/aria-(pressed|checked)="true"/)
  })

  it("makes its toggle groups fluid hover containers", () => {
    const multiple = getTag(renderFormatting(parts), "toolbar-toggle-group")
    expect(multiple).toContain("data-fluid-hover")
    expect(multiple).toContain("data-multiple")

    const single = getTag(
      renderFormatting(parts, { multiple: false, defaultValue: ["bold"] }),
      "toolbar-toggle-group"
    )
    expect(single).not.toContain("data-multiple")
  })

  it("renders a field and a link as items", () => {
    const { Toolbar, ToolbarInput, ToolbarLink } = parts
    const html = renderToStaticMarkup(
      <Toolbar aria-label="Find">
        <ToolbarInput aria-label="Find in page" placeholder="Find" />
        <ToolbarLink href="/docs">Docs</ToolbarLink>
      </Toolbar>
    )
    expect(getTag(html, "toolbar-input")).toMatch(/^<input/)
    expect(getTag(html, "toolbar-input")).toContain("cn-toolbar-input")
    expect(getTag(html, "toolbar-link")).toMatch(/^<a/)
    expect(getTag(html, "toolbar-link")).toContain('href="/docs"')
  })
})
