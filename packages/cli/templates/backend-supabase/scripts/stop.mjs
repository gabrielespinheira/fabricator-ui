// Stops Supabase's local stack. Your data stays in its Docker volumes.

import { spawnSync } from "node:child_process"
import path from "node:path"

const result = spawnSync("supabase", ["stop", "--output", "pretty"], {
  cwd: path.dirname(import.meta.dirname),
  stdio: "inherit",
  shell: process.platform === "win32",
})
process.exit(result.status ?? 1)
