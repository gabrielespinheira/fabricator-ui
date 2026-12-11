import { describe, expect, it } from "vitest"

import { GET } from "./route"

function request(base: string) {
  return GET(new Request(`http://localhost/api/removed-base/${base}`), {
    params: Promise.resolve({ base }),
  })
}

describe("a removed base's registry URL", () => {
  it.each([
    ["radix", "Radix UI"],
    ["aria", "React Aria"],
  ])("answers 410 for %s with the reason and the guide", async (base, name) => {
    const response = await request(base)
    expect(response.status).toBe(410)
    const body: unknown = await response.json()
    expect(body).toMatchObject({
      message: expect.stringContaining(name),
    })
    expect(JSON.stringify(body)).toContain(
      "/docs/installation/migrate-to-base-ui"
    )
  })

  it("is not found for any other base", async () => {
    expect((await request("base")).status).toBe(404)
  })
})
