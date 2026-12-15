import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
} from "@/registry/bases/base/ui/avatar"

vi.mock("@/app/(create)/components/icon-placeholder", () => ({
  IconPlaceholder: () => <svg data-icon-placeholder="" />,
}))

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

// The server render is what shows before an image loads, and what stays when
// it fails: the fallback.
function getFallback(markup: string) {
  return markup.match(/data-slot="avatar-fallback"[^>]*>(.*?)<\/span>/)?.[1]
}

describe("Avatar props", () => {
  it("shows the initials of `alt` until the image loads", () => {
    const markup = render(<Avatar src="/ada.png" alt="Ada Lovelace" />)
    expect(getFallback(markup)).toBe("AL")
  })

  it("names the avatar once, on its root", () => {
    const markup = render(<Avatar src="/ada.png" alt="Ada Lovelace" />)
    expect(markup).toMatch(/role="img"[^>]*aria-label="Ada Lovelace"/)
    expect(markup).toMatch(/data-slot="avatar-fallback"[^>]*aria-hidden="true"/)
    expect(markup).not.toContain("tabindex")
  })

  it("shows the fallback it's given, text or node", () => {
    expect(
      getFallback(render(<Avatar alt="Ada Lovelace" fallback="AdL" />))
    ).toBe("AdL")
    expect(
      getFallback(render(<Avatar alt="Ada Lovelace" fallback={<b>A</b>} />))
    ).toBe("<b>A</b>")
  })

  it("shows a person icon with no name to take initials from", () => {
    expect(getFallback(render(<Avatar src="/broken.png" />))).toContain(
      "data-icon-placeholder"
    )
  })

  it("stays decorative with an empty alt", () => {
    const markup = render(<Avatar src="/ada.png" alt="" fallback="AL" />)
    expect(markup).not.toContain('role="img"')
    expect(markup).not.toContain("aria-hidden")
  })

  it("keeps a badge passed as a child", () => {
    const markup = render(
      <Avatar alt="Ada Lovelace">
        <AvatarBadge />
      </Avatar>
    )
    expect(getFallback(markup)).toBe("AL")
    expect(markup).toContain('data-slot="avatar-badge"')
  })

  it("marks its shape for the style map, a circle by default", () => {
    expect(render(<Avatar alt="Ada" />)).toContain('data-shape="circle"')
    expect(render(<Avatar alt="Acme" shape="square" />)).toContain(
      'data-shape="square"'
    )
  })
})

describe("Avatar tooltip", () => {
  it("takes focus and its name from a string tooltip", () => {
    const markup = render(<Avatar tooltip="Ada Lovelace" />)
    expect(markup).toMatch(/aria-label="Ada Lovelace"/)
    expect(markup).toContain('tabindex="0"')
    expect(getFallback(markup)).toBe("AL")
  })

  it("shows the alt text for `tooltip`", () => {
    const markup = render(<Avatar src="/ada.png" alt="Ada Lovelace" tooltip />)
    expect(markup).toMatch(/aria-label="Ada Lovelace"/)
    expect(markup).toContain('tabindex="0"')
  })

  it("prefers alt as the name when the tooltip is a node", () => {
    const markup = render(
      <Avatar alt="Ada Lovelace" tooltip={<span>Ada, admin</span>} />
    )
    expect(markup).toMatch(/aria-label="Ada Lovelace"/)
    expect(markup).toContain('tabindex="0"')
  })

  it("adds no tooltip for an empty one", () => {
    const markup = render(<Avatar alt="Ada Lovelace" tooltip="" />)
    expect(markup).not.toContain("tabindex")
  })

  it("names the avatars in a group by their tooltips", () => {
    const markup = render(
      <AvatarGroup>
        <Avatar src="/ada.png" alt="Ada Lovelace" tooltip />
        <Avatar alt="Grace Hopper" tooltip />
        <AvatarGroupCount>+3</AvatarGroupCount>
      </AvatarGroup>
    )
    expect(markup.match(/tabindex="0"/g)).toHaveLength(2)
    expect(markup).toMatch(/aria-label="Grace Hopper"/)
    expect(markup).toContain('data-slot="avatar-group-count"')
  })
})

describe("Avatar parts", () => {
  it("still composes its image and fallback by hand (contract 1)", () => {
    const markup = render(
      <Avatar>
        <AvatarImage src="/ada.png" alt="Ada Lovelace" />
        <AvatarFallback>AL</AvatarFallback>
      </Avatar>
    )
    expect(markup.match(/data-slot="avatar-fallback"/g)).toHaveLength(1)
    expect(getFallback(markup)).toBe("AL")
    expect(markup).not.toContain('role="img"')
  })

  it("names composed parts by a string tooltip, as before", () => {
    const markup = render(
      <Avatar tooltip="Ada Lovelace">
        <AvatarFallback>AL</AvatarFallback>
      </Avatar>
    )
    expect(markup.match(/data-slot="avatar-fallback"/g)).toHaveLength(1)
    expect(markup).toMatch(/role="img"[^>]*aria-label="Ada Lovelace"/)
  })
})
