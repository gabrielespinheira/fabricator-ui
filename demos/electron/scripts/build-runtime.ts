// Bundles the agent runtime (the agent-runtime registry item) into
// dist/agent-runtime.mjs for the main process: Electron runs Node, which
// can't import the item's TypeScript. Its packages stay outside the bundle
// and load from the workspace's node_modules, where apps/web installs them:
// @ai-sdk/harness-acp reads its bridge from the files beside its own code,
// and one copy of `ai` serves both the runtime and the harness.
import { spawnSync } from "node:child_process"
import path from "node:path"
import { fileURLToPath } from "node:url"

const directory = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const entry = path.resolve(
  directory,
  "../../apps/web/registry/fabricator/shared/lib/agent-runtime.ts"
)

/** Writes dist/agent-runtime.mjs with Bun, which runs this script. */
export function buildAgentRuntime() {
  const result = spawnSync(
    process.execPath,
    [
      "build",
      entry,
      "--target=node",
      "--format=esm",
      "--packages=external",
      `--outfile=${path.join(directory, "dist", "agent-runtime.mjs")}`,
    ],
    { stdio: ["ignore", "ignore", "inherit"] }
  )
  if (result.status !== 0) {
    throw new Error("The agent runtime didn't bundle; see the errors above.")
  }
}

if (import.meta.main) buildAgentRuntime()
