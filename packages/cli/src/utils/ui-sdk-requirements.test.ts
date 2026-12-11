import { describe, expect, it } from "vitest"

import {
  findUnmetUiSdkRequirements,
  getUiSdkRequirementsMessage,
  toDeclaredVersion,
} from "./ui-sdk-requirements"

describe("toDeclaredVersion", () => {
  it("reads the version out of a range", () => {
    expect(toDeclaredVersion("^19.2.10")).toBe("19.2.10")
    expect(toDeclaredVersion("~18.3.1")).toBe("18.3.1")
    expect(toDeclaredVersion(">=19.0.0")).toBe("19.0.0")
    expect(toDeclaredVersion("19.3.0-canary.1")).toBe("19.3.0-canary.1")
  })

  it("gives up on tags, workspaces and URLs", () => {
    expect(toDeclaredVersion("latest")).toBeUndefined()
    expect(toDeclaredVersion("workspace:*")).toBeUndefined()
    expect(toDeclaredVersion(undefined)).toBeUndefined()
  })
})

describe("findUnmetUiSdkRequirements", () => {
  it("names React 18 and old React types", () => {
    expect(
      findUnmetUiSdkRequirements({
        dependencies: { react: "^18.3.1" },
        devDependencies: { "@types/react": "^19.1.0" },
      })
    ).toEqual([
      { name: "react", declared: "18.3.1", minimum: "19.0.0" },
      { name: "@types/react", declared: "19.1.0", minimum: "19.2.10" },
    ])
  })

  it("passes React 19 with current types", () => {
    expect(
      findUnmetUiSdkRequirements({
        dependencies: { react: "19.2.0" },
        devDependencies: { "@types/react": "^19.2.10" },
      })
    ).toEqual([])
  })

  it("skips what it can't read or the project doesn't declare", () => {
    expect(
      findUnmetUiSdkRequirements({ dependencies: { react: "latest" } })
    ).toEqual([])
    expect(findUnmetUiSdkRequirements(undefined)).toEqual([])
  })
})

describe("getUiSdkRequirementsMessage", () => {
  it("lists each package with what to install", () => {
    expect(
      getUiSdkRequirementsMessage([
        { name: "react", declared: "18.3.1", minimum: "19.0.0" },
      ])
    ).toBe(
      "UI SDK needs react 19.0.0 or later (this project has 18.3.1). Install react@^19.0.0, or use -b base."
    )
  })
})
