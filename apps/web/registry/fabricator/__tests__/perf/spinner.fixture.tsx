import * as React from "react"

import { Spinner } from "@/registry/bases/__base__/ui/spinner"

import { mountFixture } from "./mount"

const COUNT = 200
const rows = Array.from({ length: COUNT }, (_, index) => index)

mountFixture({
  // What a list of loading rows mounts: the look picks the pattern.
  defaults: () => (
    <div id="spinners">
      {rows.map((row) => (
        <Spinner key={row} />
      ))}
    </div>
  ),
  named: () => (
    <div id="spinners">
      {rows.map((row) => (
        <Spinner key={row} variant="wave" />
      ))}
    </div>
  ),
  // A region with its own look, inside a page with another.
  region: () => (
    <div id="spinners" data-look-region="">
      <Spinner />
    </div>
  ),
})
