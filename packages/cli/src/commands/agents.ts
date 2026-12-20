import {
  ASSISTANT_VALUES,
  detectSkillSets,
  getAssistantLabel,
  getStackSkills,
  type Assistant,
} from "@fabricator-ui/setup"
import { Command } from "commander"

import { installStackSkills, readProjectManifests } from "../setup/agent-skills"
import { writeSkill } from "../setup/skill"
import { highlight, logger } from "../utils/logger"
import { fail, resolveCwd } from "./shared"

function parseAssistants(values: string[]): Assistant[] {
  return values
    .flatMap((value) => value.split(","))
    .map((value) => {
      const assistant = ASSISTANT_VALUES.find((name) => name === value)
      if (!assistant) {
        throw new Error(
          `Unknown assistant "${value}". Use one of: ${ASSISTANT_VALUES.join(", ")}.`
        )
      }
      return assistant
    })
}

export function createAgentsCommand(): Command {
  const agents = new Command("agents").description(
    "set up AI assistants: Fabricator UI's skill and your stack's"
  )
  agents
    .command("add")
    .description("set up one or more assistants in this project")
    .argument("<assistants...>", ASSISTANT_VALUES.join(", "))
    .option("--no-skill", "don't install the Fabricator UI skill")
    .option(
      "--no-stack-skills",
      "don't install the official skills for the frameworks and backend the project uses"
    )
    .option(
      "-c, --cwd <cwd>",
      "the working directory (default: current directory)"
    )
    .action(
      async (
        values: string[],
        options: { skill?: boolean; stackSkills?: boolean; cwd?: string }
      ) => {
        try {
          const cwd = resolveCwd(options.cwd)
          const assistants = parseAssistants(values)
          if (options.skill !== false) {
            for (const directory of writeSkill(cwd, assistants)) {
              logger.success(`Wrote the skill to ${highlight.info(directory)}.`)
            }
          }
          if (options.stackSkills !== false) {
            const manifests = readProjectManifests(cwd)
            const skills = getStackSkills(
              detectSkillSets(manifests.map(({ manifest }) => manifest))
            )
            const results = await installStackSkills(cwd, assistants, skills, {
              appDirs: manifests.map(({ dir }) => dir),
            })
            for (const { name, error } of results) {
              if (error) logger.warn(`Couldn't install ${name}: ${error}`)
              else logger.success(`Installed ${highlight.info(name)}.`)
            }
          }
          logger.log(
            `Set up ${assistants.map(getAssistantLabel).join(" and ")}.`
          )
        } catch (error) {
          fail(error)
        }
      }
    )
  return agents
}
