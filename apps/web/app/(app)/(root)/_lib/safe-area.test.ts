import { expect, it } from "vitest"

import { getPreviewDevice } from "./look"
import { getSafeArea } from "./safe-area"

// The still and the running page are laid out at the phone's own width, so
// the bars take the same points they take on the phone.
it("gives an iPhone's page the room its bars cover", () => {
  const { viewport } = getPreviewDevice("iphone")
  expect(getSafeArea("iphone", viewport)).toEqual({ top: 54, bottom: 34 })
})
