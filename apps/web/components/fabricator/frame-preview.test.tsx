import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it } from "vitest"

import { FramePreview } from "./frame-preview"

// A browser loads a hidden iframe at once, whatever its `loading`, so a
// server-rendered frame in a hidden panel would load a page nobody sees.
it.each([false, true])(
  "leaves the page out of a server-rendered frame (fit: %s)",
  (fit) => {
    const html = renderToStaticMarkup(
      <FramePreview src="/view/base-fabricator/demo" title="Demo" fit={fit} />
    )
    expect(html).toContain("<iframe")
    expect(html).not.toContain("/view/base-fabricator/demo")
  }
)
