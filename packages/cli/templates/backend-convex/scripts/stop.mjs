// Stops Convex's containers. Your data stays in their Docker volume.

import { spawnSync } from "node:child_process"
import path from "node:path"

const result = spawnSync("docker", ["compose", "stop"], {
  cwd: path.dirname(import.meta.dirname),
  stdio: "inherit",
})
process.exit(result.status ?? 1)
