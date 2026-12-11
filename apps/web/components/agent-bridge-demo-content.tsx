"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"
import { getAgent } from "@/styles/ui-sdk-fabricator/lib/agent"
import { Button as UiSdkButton } from "@/styles/ui-sdk-fabricator/ui/button"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/styles/ui-sdk-fabricator/ui/field"
import { Input } from "@/styles/ui-sdk-fabricator/ui/input"
import { Rating } from "@/styles/ui-sdk-fabricator/ui/rating"
import { Switch } from "@/styles/ui-sdk-fabricator/ui/switch"

type AgentStep = Parameters<
  ReturnType<typeof getAgent>["act"]
>[0]["steps"][number]

// The form is UI SDK, so the bridge sees it, Rating included through its
// agent surface. The buttons that drive the demo are Base UI, so they stay
// out of the snapshot.
export function AgentBridgeDemoContent() {
  const [output, setOutput] = React.useState("")

  async function act(step: AgentStep) {
    const result = await getAgent().act({ steps: [step] })
    setOutput(JSON.stringify(result, null, 2))
  }

  return (
    <div className="not-typeset flex flex-col gap-6 rounded-xl border p-6">
      <FieldGroup className="max-w-sm">
        <Field>
          <FieldLabel>Project name</FieldLabel>
          <Input defaultValue="Apollo" />
        </Field>
        <Field orientation="horizontal">
          <Switch id="agent-demo-deploy-email" defaultChecked />
          <FieldLabel htmlFor="agent-demo-deploy-email">
            Email me about deploys
          </FieldLabel>
        </Field>
        <Field>
          <FieldLabel id="agent-demo-deploy-rating">Last deploy</FieldLabel>
          <Rating aria-labelledby="agent-demo-deploy-rating" defaultValue={3} />
        </Field>
        <UiSdkButton
          variant="destructive"
          className="self-start"
          data-agent-confirm="Deletes the project and its deploys"
        >
          Delete project
        </UiSdkButton>
      </FieldGroup>
      <div className="flex flex-wrap gap-2 border-t pt-6">
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            setOutput(JSON.stringify(getAgent().snapshot(), null, 2))
          }
        >
          Read the page
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            act({ ref: "Project name", action: "setValue", args: ["Atlas"] })
          }
        >
          Rename to Atlas
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => act({ ref: "Last deploy", action: "rate", args: [5] })}
        >
          Rate it 5 stars
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => act({ ref: "Delete project", action: "press" })}
        >
          Delete the project
        </Button>
      </div>
      <pre
        aria-live="polite"
        aria-label="What the agent gets"
        className="max-h-72 min-h-24 overflow-auto rounded-lg bg-muted p-4 font-mono text-xs break-words whitespace-pre-wrap text-muted-foreground"
      >
        {output || "Pick an action to see what the agent gets."}
      </pre>
    </div>
  )
}
