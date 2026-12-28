# @fabricator-ui/setup

The model of a Fabricator UI project: what someone chose, the command that creates it, and the steps the CLI runs. The website's [Get started](https://fabricator.sharphaw.com/create) page and the [CLI](../cli) both use it, so the page can't offer something the CLI doesn't do.

Private and pure: it reads no files, runs no commands, and is bundled into the CLI.

| Module                                   | What                                                                   |
| ---------------------------------------- | ---------------------------------------------------------------------- |
| `setup.ts`                               | The choices (frameworks, apps, tooling, runners) and which go together |
| `cli-args.ts`                            | A setup as `fabcli` arguments                                          |
| `plan.ts`                                | The steps for a setup, and what to run next                            |
| `tree.ts`                                | The folders and files a setup creates                                  |
| `agent-prompt.ts`                        | A prompt for an AI assistant to finish the setup                       |
| `agent-files.ts`, `agent-skills.ts`      | The `AGENTS.md` section, and the skills for each stack                 |
| `backend.ts`, `blocks.ts`                | Backends, sign-in and the blocks offered as pages                      |
| `react-package.ts`, `package-imports.ts` | Package names under both npm scopes, and imports rewritten to them     |

A new choice starts here: add it to `setup.ts`, `cli-args.ts` and `plan.ts`, then do its step in `packages/cli/src/setup/steps.ts`. [`docs/CLI.md`](../../docs/CLI.md) has the rules.

```bash
bun run --cwd packages/setup test
bun run --cwd packages/setup typecheck
```
