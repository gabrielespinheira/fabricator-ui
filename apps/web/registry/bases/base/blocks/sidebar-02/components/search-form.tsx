"use client"

import { Label } from "@/registry/bases/base/ui/label"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarInput,
} from "@/registry/bases/base/ui/sidebar"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export function SearchForm({ ...props }: React.ComponentProps<"form">) {
  return (
    <form {...props}>
      <SidebarGroup className="py-0">
        <SidebarGroupContent className="relative">
          <Label htmlFor="search" className="sr-only">
            Search
          </Label>
          <SidebarInput
            id="search"
            placeholder="Search the docs..."
            className="ps-(--density-32)"
          />
          <IconPlaceholder
            lucide="SearchIcon"
            tabler="IconSearch"
            hugeicons="SearchIcon"
            phosphor="MagnifyingGlassIcon"
            remixicon="RiSearchLine"
            className="pointer-events-none absolute start-(--density-8) top-1/2 size-(--density-icon-16) -translate-y-1/2 [stroke-width:var(--density-icon-stroke-16)] text-muted-foreground select-none"
          />
        </SidebarGroupContent>
      </SidebarGroup>
    </form>
  )
}
