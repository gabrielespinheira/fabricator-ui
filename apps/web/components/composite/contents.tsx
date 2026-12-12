"use client"
import * as React from "react"
import { ChevronDownIcon, ListIcon } from "@fabricator-ui/icons"

import { compositeSections, getCompositeTitle } from "@/lib/composite"
import { FluidNav, FluidNavLink } from "@/components/fabricator/fluid-nav"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
} from "@/styles/base-fabricator/ui/dropdown-menu"

const groups = compositeSections.slice(0, 2)
const targets = [...groups.flatMap((group) => [...group.items]), "examples"]

export function Contents() {
  const [active, setActive] = React.useState("surface")
  React.useEffect(() => {
    const sections = targets
      .map((id) => document.getElementById(id))
      .filter((node) => node !== null)
    function track() {
      const current = sections.findLast(
        (node) => node.getBoundingClientRect().top <= window.innerHeight * 0.35
      )
      setActive(current?.id ?? "surface")
    }
    track()
    window.addEventListener("scroll", track, { passive: true })
    window.addEventListener("resize", track)
    return () => {
      window.removeEventListener("scroll", track)
      window.removeEventListener("resize", track)
    }
  }, [])
  React.useEffect(() => {
    // Old docs and shared links used the category hash with a lesson query.
    function followLegacyLink() {
      const params = new URLSearchParams(location.search)
      for (const group of groups) {
        const requested = params.get(group.id.slice(0, -1))
        const id = group.items.find((item) => item === requested)
        if (id && (!location.hash || location.hash === "#" + group.id))
          document.getElementById(id)?.scrollIntoView()
      }
    }
    followLegacyLink()
    window.addEventListener("popstate", followLegacyLink)
    return () => window.removeEventListener("popstate", followLegacyLink)
  }, [])
  return (
    <>
      <aside className="sticky top-6 no-scrollbar hidden max-h-[calc(100svh-3rem)] scroll-fade-y self-start overflow-y-auto lg:block">
        <FluidNav
          className="gap-1 [@media(max-height:760px)]:gap-0"
          aria-label="On this page"
        >
          {groups.map((group) => (
            <React.Fragment key={group.id}>
              <a
                className="mt-4 mb-1 px-3 text-sm font-medium first:mt-0"
                href={"#" + group.id}
              >
                {group.label}
              </a>
              {group.items.map((id) => (
                <FluidNavLink
                  key={id}
                  href={"#" + id}
                  active={id === active}
                  className="px-3 py-1 text-sm"
                >
                  {getCompositeTitle(id)}
                </FluidNavLink>
              ))}
            </React.Fragment>
          ))}
          <FluidNavLink
            href="#examples"
            active={active === "examples"}
            className="mt-3 px-3 py-1 text-sm font-medium"
          >
            Examples
          </FluidNavLink>
        </FluidNav>
      </aside>
      <nav
        className="sticky top-0 z-30 flex items-center justify-between bg-background py-2 lg:hidden"
        aria-label="On this page"
      >
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button size="sm" variant="outline" />}>
            <ListIcon />
            <span className="max-[380px]:sr-only sm:hidden">Jump to</span>
            <span className="hidden sm:inline">
              {getCompositeTitle(active)}
            </span>
            <ChevronDownIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {groups.map((group) => (
              <DropdownMenuGroup key={group.id}>
                <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                {group.items.map((id) => (
                  <DropdownMenuItem
                    key={id}
                    render={
                      <a aria-label={getCompositeTitle(id)} href={"#" + id} />
                    }
                  >
                    {getCompositeTitle(id)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            ))}
            <DropdownMenuItem
              render={<a aria-label="Examples" href="#examples" />}
            >
              Examples
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <div className="flex items-center max-[380px]:[&_a]:px-2">
          {compositeSections.map((group) => (
            <Button
              variant="ghost"
              size="sm"
              key={group.id}
              nativeButton={false}
              render={<a aria-label={group.label} href={"#" + group.id} />}
            >
              {group.label}
            </Button>
          ))}
        </div>
      </nav>
    </>
  )
}
