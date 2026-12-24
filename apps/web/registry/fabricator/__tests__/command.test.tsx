import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import * as BaseCommand from "@/registry/bases/base/ui/command"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: ({ lucide }: { lucide: string }) => (
    <svg data-icon-name={lucide} />
  ),
}))

describe.each([["base", BaseCommand]] as const)(
  "%s command",
  (
    _,
    {
      Command,
      CommandEmpty,
      CommandFooter,
      CommandGroup,
      CommandInput,
      CommandItem,
      CommandItemContent,
      CommandItemDescription,
      CommandItemIcon,
      CommandItemTitle,
      CommandList,
      CommandLoading,
      CommandPage,
      CommandSeparator,
      CommandShortcut,
    }
  ) => {
    it("hides decorative dividers from listbox semantics", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandSeparator />
        </Command>
      )
      expect(html).toMatch(
        /data-slot="command-separator"[^>]*aria-hidden="true"/
      )
    })

    it("pins a density through size", () => {
      const html = renderToStaticMarkup(<Command size="sm" />)
      expect(html).toMatch(/data-slot="command"[^>]*data-size="sm"/)
    })

    it("shows the root until a page opens", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandList>
            <CommandGroup heading="Settings">
              <CommandItem page="theme">Change theme</CommandItem>
            </CommandGroup>
            <CommandPage name="theme" title="Theme">
              <CommandItem>Dark</CommandItem>
            </CommandPage>
          </CommandList>
        </Command>
      )
      expect(html).toContain("Change theme")
      expect(html).not.toContain("Dark")
    })

    it("shows only the open page's rows", () => {
      const html = renderToStaticMarkup(
        <Command defaultPages={["theme"]}>
          <CommandInput />
          <CommandList>
            <CommandGroup heading="Settings">
              <CommandItem page="theme">Change theme</CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandItem>Loose row</CommandItem>
            <CommandPage name="theme" title="Theme">
              <CommandItem>Dark</CommandItem>
            </CommandPage>
            <CommandPage name="people" title="Assign to">
              <CommandItem>Ana</CommandItem>
            </CommandPage>
          </CommandList>
        </Command>
      )
      expect(html).toContain("Dark")
      expect(html).not.toContain("Change theme")
      expect(html).not.toContain("Loose row")
      expect(html).not.toContain("Ana")
      expect(html).not.toContain('data-slot="command-separator"')
      expect(html).toMatch(/data-slot="command"[^>]*data-page="theme"/)
    })

    it("marks a row that opens a page and draws its chevron", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandList>
            <CommandItem page="theme">Change theme</CommandItem>
          </CommandList>
        </Command>
      )
      expect(html).toMatch(/data-slot="command-item"[^>]*data-page="theme"/)
      expect(html).toContain("ChevronRightIcon")
    })

    it("lays out a rich row from its parts", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandList>
            <CommandItem>
              <CommandItemIcon>
                <svg />
              </CommandItemIcon>
              <CommandItemContent>
                <CommandItemTitle>Calendar</CommandItemTitle>
                <CommandItemDescription>Plan the week</CommandItemDescription>
              </CommandItemContent>
              <CommandShortcut keys={["⌘", "K"]} />
            </CommandItem>
          </CommandList>
        </Command>
      )
      for (const slot of [
        "command-item-icon",
        "command-item-content",
        "command-item-title",
        "command-item-description",
      ])
        expect(html).toContain(`data-slot="${slot}"`)
      expect(html.match(/<kbd/g)).toHaveLength(2)
    })

    it("gives the empty state an icon, a message and a suggestion", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandList>
            <CommandEmpty description="Try another word.">
              No results
            </CommandEmpty>
          </CommandList>
        </Command>
      )
      expect(html).toContain('data-slot="command-empty-icon"')
      expect(html).toContain("No results")
      expect(html).toContain("Try another word.")
    })

    it("swaps the empty state for skeleton rows while loading", () => {
      const html = renderToStaticMarkup(
        <Command loading>
          <CommandInput />
          <CommandList>
            <CommandEmpty>No results</CommandEmpty>
            <CommandLoading rows={2} />
          </CommandList>
        </Command>
      )
      expect(html).not.toContain("No results")
      expect(html).toContain('role="progressbar"')
      expect(html.match(/data-slot="command-loading-row"/g)).toHaveLength(2)
      expect(html).toContain('data-slot="command-input-spinner"')
      expect(html).toMatch(/data-slot="command"[^>]*aria-busy="true"/)
    })

    it("marks its empty state uncounted on the server, so rows can hide it", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandList>
            <CommandEmpty>No results</CommandEmpty>
            <CommandItem>Dark</CommandItem>
          </CommandList>
        </Command>
      )
      expect(html).toMatch(/data-slot="command-empty"[^>]*data-uncounted=""/)
    })

    it("renders no loading rows when idle", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandList>
            <CommandLoading />
          </CommandList>
        </Command>
      )
      expect(html).not.toContain("command-loading")
    })

    it("lists key hints in the footer beside its own content", () => {
      const html = renderToStaticMarkup(
        <Command>
          <CommandFooter>3 results</CommandFooter>
        </Command>
      )
      expect(html).toContain("3 results")
      expect(html).toContain("Navigate")
      expect(html).toContain("Select")
      expect(html).not.toContain("Close")
    })

    it("offers back in the footer inside a page", () => {
      const html = renderToStaticMarkup(
        <Command defaultPages={["theme"]}>
          <CommandFooter />
        </Command>
      )
      expect(html).toContain("Back")
    })
  }
)
