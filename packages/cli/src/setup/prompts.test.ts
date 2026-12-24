import { DEFAULT_PROJECT_SETUP, type ProjectSetup } from "@fabricator-ui/setup"
import { describe, expect, it, vi } from "vitest"

import { askForDistribution } from "./prompts"

vi.mock("../commands/shared", () => ({
  promptSelect: vi.fn(async () => "package"),
  promptCheckboxes: vi.fn(),
  exitIfCancelled: (value: unknown) => value,
}))

const setup = (changes: Partial<ProjectSetup> = {}): ProjectSetup => ({
  ...DEFAULT_PROJECT_SETUP,
  ...changes,
})

describe("askForDistribution", () => {
  it("asks when the package can serve the project", async () => {
    const { promptSelect } = await import("../commands/shared")
    await expect(askForDistribution(setup(), {})).resolves.toBe("package")
    expect(promptSelect).toHaveBeenCalledOnce()
  })

  it("copies components in when the answers rule the package out", async () => {
    await expect(
      askForDistribution(setup({ framework: "astro" }), {})
    ).resolves.toBe("source")
    await expect(
      askForDistribution(setup({ project: "new" }), {})
    ).resolves.toBe("source")
  })

  it("refuses an answer the package flag can't serve", async () => {
    await expect(
      askForDistribution(setup({ project: "new" }), {
        distribution: "package",
      })
    ).rejects.toThrow("Create a monorepo")
  })

  it("keeps what a flag already chose", async () => {
    await expect(
      askForDistribution(setup(), { distribution: "source" })
    ).resolves.toBe("source")
    await expect(
      askForDistribution(setup({ distribution: "source" }), {
        spinner: "ripple",
      })
    ).resolves.toBe("source")
  })
})
