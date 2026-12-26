"use client"

import { automationIcons } from "@/registry/bases/__base__/blocks/automation-01/components/automation-icons"
import { AUTOMATION_STEPS } from "@/registry/bases/__base__/blocks/automation-01/lib/automation-steps"
import { createAutomationKit } from "@/registry/bases/__base__/ui/canvas-automation"

/** The steps in lib/automation-steps.ts, and none of the kit's own. */
export const automationStepsKit = createAutomationKit({
  steps: AUTOMATION_STEPS.map((step) => ({
    ...step,
    icon: automationIcons[step.icon],
  })),
  exclude: true,
})
