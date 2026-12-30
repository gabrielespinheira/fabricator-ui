import type * as React from "react"
import {
  BellIcon,
  BotIcon,
  BrainIcon,
  BugIcon,
  CalendarClockIcon,
  CodeIcon,
  CreditCardIcon,
  DatabaseIcon,
  FilterIcon,
  GlobeIcon,
  HourglassIcon,
  MailIcon,
  MergeIcon,
  MessageSquareIcon,
  ReceiptIcon,
  SearchIcon,
  SparklesIcon,
  SplitIcon,
  UserCheckIcon,
  UserIcon,
  WebhookIcon,
} from "@fabricator-ui/icons-react-native"

import {
  AUTOMATION_STEPS,
  type AutomationStepIcon,
} from "@/registry/bases/__base__/blocks/automation-01/lib/automation-steps"
import { createAutomationKit } from "@/registry/native/ui/canvas-automation"

const ICONS: Record<AutomationStepIcon, React.ReactElement> = {
  agent: <BotIcon />,
  approval: <UserCheckIcon />,
  bell: <BellIcon />,
  bug: <BugIcon />,
  card: <CreditCardIcon />,
  chat: <MessageSquareIcon />,
  code: <CodeIcon />,
  condition: <FilterIcon />,
  database: <DatabaseIcon />,
  http: <GlobeIcon />,
  mail: <MailIcon />,
  memory: <BrainIcon />,
  merge: <MergeIcon />,
  model: <SparklesIcon />,
  receipt: <ReceiptIcon />,
  router: <SplitIcon />,
  schedule: <CalendarClockIcon />,
  search: <SearchIcon />,
  user: <UserIcon />,
  wait: <HourglassIcon />,
  webhook: <WebhookIcon />,
}

/** The web block's steps, with this platform's icons and none of the kit's own. */
export const automationStepsKit = createAutomationKit({
  steps: AUTOMATION_STEPS.map((step) => ({ ...step, icon: ICONS[step.icon] })),
  exclude: true,
})
