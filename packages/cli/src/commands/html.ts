import { existsSync } from "node:fs"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { Command } from "commander"

import pkg from "../../package.json" with { type: "json" }
import { getHtmlBaseUrl, isItemName, renderStarterPage } from "../utils/html"
import { highlight, logger } from "../utils/logger"
import { fail, resolveCwd } from "./shared"

export type HtmlNewOptions = {
  block?: string
  force?: boolean
  cwd?: string
}

export async function createHtmlPage(file: string, options: HtmlNewOptions) {
  if (options.block !== undefined && !isItemName(options.block))
    fail(
      `Invalid block name: ${options.block}. Use a registry name such as login-01.`
    )
  const target = path.resolve(resolveCwd(options.cwd), file)
  if (path.extname(target) !== ".html")
    fail(`${file} isn't an .html file. Name it like home.html.`)
  if (existsSync(target) && !options.force)
    fail(`${file} already exists. Pass --force to replace it.`)
  const page = renderStarterPage({
    scriptUrl: `${getHtmlBaseUrl(pkg.version)}/fabricator.js`,
    title: path.basename(target, ".html"),
    block: options.block,
  })
  await mkdir(path.dirname(target), { recursive: true })
  await writeFile(target, page)
  logger.success(
    `Created ${highlight.info(path.relative(process.cwd(), target) || file)}.`
  )
  logger.note(
    "Open it in a browser. Add ?frames=390,1280 for phone and desktop, ?theme=dark, or ?fidelity=low."
  )
}

export function createHtmlCommand(): Command {
  const command = new Command("html").description(
    "make wireframes in plain HTML with Fabricator UI components"
  )
  command
    .command("new")
    .description("write a wireframe page that loads Fabricator UI from the CDN")
    .argument("<file>", "the .html file to create")
    .option("--block <name>", "start from a registry block, such as login-01")
    .option("-f, --force", "replace the file if it exists")
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .action(async (file: string, options: HtmlNewOptions) => {
      try {
        await createHtmlPage(file, options)
      } catch (error) {
        fail(error)
      }
    })
  return command
}
