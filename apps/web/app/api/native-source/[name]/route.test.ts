import { describe, expect, it } from "vitest"

import { GET } from "./route"

function request(name: string) {
  return GET(new Request(`http://localhost/api/native-source/${name}`), {
    params: Promise.resolve({ name }),
  })
}

describe("GET /api/native-source/[name]", () => {
  it("answers with a native component's files, highlighted, and its dependencies", async () => {
    const response = await request("button")
    const json = await response.json()

    expect(response.status).toBe(200)
    expect(json.dependencies).toContain("react-native-reanimated")
    expect(json.files[0].title).toBe("components/ui/button.tsx")
    expect(json.files[0].code).toContain("function Button")
    expect(json.files[0].html).toContain("<pre")
  })

  it("serves the native Data Table", async () => {
    expect((await request("data-table")).status).toBe(200)
  })

  it("answers 404 for a name with no native component", async () => {
    expect((await request("missing-component")).status).toBe(404)
    expect((await request("../secrets")).status).toBe(404)
  })
})
