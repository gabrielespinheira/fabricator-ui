import {
  type CopilotProposalInput,
  type CopilotProposalOutput,
  PROPOSE_CHANGE,
} from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-replies"
import { type CopilotChange } from "@/registry/bases/__base__/blocks/copilot-01/lib/copilot-tasks"
import { defineChatComponent } from "@/registry/bases/__base__/lib/chat-component-model"

// The change a copilot can propose, defined once: the page draws it, and the
// same definition becomes the agent's tool on the server.

export type ProposalInput = Partial<CopilotProposalInput>

// The input is JSON Schema, which a model reads; it types as a plain record,
// so the renderer reads it through ProposalInput.
export const proposeChange = defineChatComponent({
  name: PROPOSE_CHANGE,
  title: "Proposed change",
  description:
    "Propose changes to the tasks on the page. The person applies or discards them; wait for their answer before saying it's done.",
  input: {
    type: "object",
    properties: {
      summary: { type: "string", description: "What the change does." },
      changes: {
        type: "array",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            field: { type: "string", enum: ["owner", "due"] },
            to: { type: "string" },
          },
          required: ["id", "field", "to"],
        },
      },
    },
    required: ["summary", "changes"],
  },
  mode: "ask",
  text: ({ input, output }) => {
    const { summary } = input as ProposalInput
    const result = output as CopilotProposalOutput | undefined
    if (!result) return summary ?? "Proposing a change"
    return result.applied ? `Applied: ${summary}` : "Discarded the change"
  },
  modelOutput: ({ output }) =>
    (output as CopilotProposalOutput).applied
      ? "The person applied the change."
      : "The person discarded the change.",
})

/** What pressing the button does: "Move both", "Apply all 3". */
export function getApplyLabel(changes: readonly Partial<CopilotChange>[]) {
  const verb = changes.every((change) => change.field === "owner")
    ? "Move"
    : "Apply"
  if (changes.length === 1) return `${verb} it`
  return changes.length === 2 ? `${verb} both` : `${verb} all ${changes.length}`
}
