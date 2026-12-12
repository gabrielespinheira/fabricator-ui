import { describe, expect, it } from "vitest"

import { GET } from "./route"

function request(name: string) {
  return GET(new Request(`http://localhost/api/native-example/${name}`), {
    params: Promise.resolve({ name }),
  })
}

describe("GET /api/native-example/[name]", () => {
  it("answers with a component's React Native example, highlighted", async () => {
    const response = await request("button")
    const json = await response.json()

    expect(response.status).toBe(200)
    expect(json.title).toBe("button-example.tsx")
    expect(json.code).toContain("function ButtonExample")
    expect(json.html).toContain("<pre")
  })

  it("serves the native Data Table", async () => {
    expect((await request("data-table")).status).toBe(200)
  })

  it("answers 404 for a name with no React Native example", async () => {
    expect((await request("missing-component")).status).toBe(404)
    expect((await request("../../package")).status).toBe(404)
  })
})
