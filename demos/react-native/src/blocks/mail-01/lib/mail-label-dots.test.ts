import { describe, expect, it } from "vitest"

import { MAIL_LABELS } from "../../../../../../apps/web/registry/fabricator/shared/blocks/mail-01/lib/mail-data"
import { MAIL_LABEL_DOTS } from "./mail-label-dots"

describe("the labels' dots", () => {
  it("are the website's colours", () => {
    expect(MAIL_LABEL_DOTS).toEqual(
      Object.fromEntries(MAIL_LABELS.map(({ id, dot }) => [id, dot]))
    )
  })
})
