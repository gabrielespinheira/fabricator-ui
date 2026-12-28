import { execFileSync } from "node:child_process"
import { lstatSync, readlinkSync, symlinkSync, unlinkSync } from "node:fs"

const project = "fabricator-ui"
const scope = ["--scope", "sharphaw"]

function vercel(...args: string[]) {
  execFileSync("vercel", [...args, ...scope], { stdio: "inherit" })
}

function stage(tree: string, sha: string) {
  process.env.NEXT_PUBLIC_APP_URL ||= "https://fabricator.sharphaw.com"
  process.env.NEXT_PUBLIC_V0_URL ||= "https://v0.dev"
  vercel("link", "--yes", "--project", project)
  vercel("pull", "--yes", "--environment=production")

  // Next traces the Expo demo's absolute node_modules links into every
  // function. Keep them out of the prebuilt output, even on a reused Mac.
  const links = new Map<string, string>()
  try {
    for (const dir of ["registry", "examples"]) {
      const link = `apps/web/${dir}/native/node_modules`
      if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) {
        links.set(link, readlinkSync(link))
        unlinkSync(link)
      }
    }
    vercel("build", "--prod")
    vercel(
      "deploy",
      "--prebuilt",
      "--archive=tgz",
      "--prod",
      "--skip-domain",
      "--meta",
      `relayTree=${tree}`,
      "--meta",
      `githubCommitSha=${sha}`
    )
  } finally {
    for (const [link, target] of links) symlinkSync(target, link)
  }
}

// Relay runs each job in its own checkout. A merge can change the commit
// SHA, but only the exact tree checked before the merge may go live.
function promote(tree: string) {
  const result = execFileSync(
    "vercel",
    [
      "list",
      project,
      ...scope,
      "--environment=production",
      "--status=READY",
      "--meta",
      `relayTree=${tree}`,
      "--limit=1",
      "--json",
    ],
    { encoding: "utf8" }
  )
  const deployment = JSON.parse(result).deployments[0]
  if (
    deployment?.name !== project ||
    deployment.target !== "production" ||
    deployment.state !== "READY" ||
    deployment.meta?.relayTree !== tree ||
    !deployment.id?.startsWith("dpl_")
  )
    throw new Error(`No ready ${project} deployment for tree ${tree}`)

  vercel("link", "--yes", "--project", project)
  vercel("promote", deployment.id, "--yes")
}

const {
  RELAY_CI_TREE: tree,
  RELAY_CI_SHA: sha,
  RELAY_CI_BRANCH: branch,
} = process.env
if (!tree || !sha) throw new Error("Run this step in the Relay pipeline.")
if (process.argv[2] === "stage") stage(tree, sha)
else if (process.argv[2] === "promote" && branch === "main") promote(tree)
else throw new Error("Only the main publish job can promote a deployment.")
