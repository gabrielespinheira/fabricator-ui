// From the repository root, run bun <this file> [baseline revision].
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const revision = process.argv[2] ?? "HEAD"
const lib = "apps/web/registry/fabricator/shared/lib"
mkdirSync("tmp", { recursive: true })
const dir = mkdtempSync("tmp/table-properties-")
for (const name of [
  "data-table-model",
  "property-model",
  "phone-model",
  "property-types",
]) {
  writeFileSync(
    join(dir, name + ".ts"),
    execFileSync("git", ["show", revision + ":" + lib + "/" + name + ".ts"])
  )
}
const entry = join(dir, "run.mjs")
writeFileSync(
  entry,
  `
import * as oldTable from "./data-table-model.ts"
import * as table from "../../${lib}/data-table-model.ts"
import * as oldProperties from "./property-model.ts"
import * as properties from "../../${lib}/property-model.ts"
import { benchmark } from "../../apps/web/registry/fabricator/__tests__/perf/table-properties.workload.mjs"
benchmark([oldTable, table], [oldProperties, properties])
`
)
const bundle = join(dir, "bench.mjs")
execFileSync("bun", ["build", entry, "--target=node", "--outfile", bundle])
for (const runtime of ["node", "bun"]) {
  console.log(
    runtime,
    execFileSync(runtime, ["--version"], { encoding: "utf8" }).trim(),
    revision,
    "ms → working tree ms"
  )
  execFileSync(runtime, [bundle], { stdio: "inherit" })
}
