import { expect, it } from "vitest"

import { getPagesFromFolder } from "./page-tree"

it("lists Composite lessons and the Examples index in the command menu", () => {
  const pages = getPagesFromFolder({
    type: "folder",
    $id: "composite",
    name: "Composite",
    children: [
      { type: "page", name: "Composite", url: "/composite/docs" },
      {
        type: "folder",
        name: "Primitives",
        children: [
          {
            type: "page",
            name: "Button",
            url: "/composite/docs/primitives/button",
          },
        ],
      },
      {
        type: "folder",
        name: "Examples",
        children: [
          { type: "page", name: "Examples", url: "/composite/docs/examples" },
        ],
      },
    ],
  })
  expect(pages.map((page) => page.name)).toEqual([
    "Composite",
    "Button · Primitives",
    "Examples",
  ])
})
