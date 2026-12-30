import { type StaticImageData } from "next/image"
import agent01Dark from "@/public/blocks/agent-01-dark.webp"
import agent01Light from "@/public/blocks/agent-01-light.webp"
import assistant01Dark from "@/public/blocks/assistant-01-dark.webp"
import assistant01Light from "@/public/blocks/assistant-01-light.webp"
import auth01Dark from "@/public/blocks/auth-01-dark.webp"
import auth01Light from "@/public/blocks/auth-01-light.webp"
import automation01Dark from "@/public/blocks/automation-01-dark.webp"
import automation01Light from "@/public/blocks/automation-01-light.webp"
import billing01Dark from "@/public/blocks/billing-01-dark.webp"
import billing01Light from "@/public/blocks/billing-01-light.webp"
import board01Dark from "@/public/blocks/board-01-dark.webp"
import board01Light from "@/public/blocks/board-01-light.webp"
import boards01Dark from "@/public/blocks/boards-01-dark.webp"
import boards01Light from "@/public/blocks/boards-01-light.webp"
import browser01Dark from "@/public/blocks/browser-01-dark.webp"
import browser01Light from "@/public/blocks/browser-01-light.webp"
import calendarApp01Dark from "@/public/blocks/calendar-app-01-dark.webp"
import calendarApp01Light from "@/public/blocks/calendar-app-01-light.webp"
import copilot01Dark from "@/public/blocks/copilot-01-dark.webp"
import copilot01Light from "@/public/blocks/copilot-01-light.webp"
import diagram01Dark from "@/public/blocks/diagram-01-dark.webp"
import diagram01Light from "@/public/blocks/diagram-01-light.webp"
import finance01Dark from "@/public/blocks/finance-01-dark.webp"
import finance01Light from "@/public/blocks/finance-01-light.webp"
import ide01Dark from "@/public/blocks/ide-01-dark.webp"
import ide01Light from "@/public/blocks/ide-01-light.webp"
import landing01Dark from "@/public/blocks/landing-01-dark.webp"
import landing01Light from "@/public/blocks/landing-01-light.webp"
import landing02Dark from "@/public/blocks/landing-02-dark.webp"
import landing02Light from "@/public/blocks/landing-02-light.webp"
import landing03Dark from "@/public/blocks/landing-03-dark.webp"
import landing03Light from "@/public/blocks/landing-03-light.webp"
import mail01Dark from "@/public/blocks/mail-01-dark.webp"
import mail01Light from "@/public/blocks/mail-01-light.webp"
import members01Dark from "@/public/blocks/members-01-dark.webp"
import members01Light from "@/public/blocks/members-01-light.webp"
import messenger01Dark from "@/public/blocks/messenger-01-dark.webp"
import messenger01Light from "@/public/blocks/messenger-01-light.webp"
import onboarding01Dark from "@/public/blocks/onboarding-01-dark.webp"
import onboarding01Light from "@/public/blocks/onboarding-01-light.webp"
import resourceTimeline01Dark from "@/public/blocks/resource-timeline-01-dark.webp"
import resourceTimeline01Light from "@/public/blocks/resource-timeline-01-light.webp"
import saas01Dark from "@/public/blocks/saas-01-dark.webp"
import saas01Light from "@/public/blocks/saas-01-light.webp"
import settings01Dark from "@/public/blocks/settings-01-dark.webp"
import settings01Light from "@/public/blocks/settings-01-light.webp"
import sketch01Dark from "@/public/blocks/sketch-01-dark.webp"
import sketch01Light from "@/public/blocks/sketch-01-light.webp"
import social01Dark from "@/public/blocks/social-01-dark.webp"
import social01Light from "@/public/blocks/social-01-light.webp"
import studio01Dark from "@/public/blocks/studio-01-dark.webp"
import studio01Light from "@/public/blocks/studio-01-light.webp"
import teamChat01Dark from "@/public/blocks/team-chat-01-dark.webp"
import teamChat01Light from "@/public/blocks/team-chat-01-light.webp"
import video01Dark from "@/public/blocks/video-01-dark.webp"
import video01Light from "@/public/blocks/video-01-light.webp"
import whiteboard01Dark from "@/public/blocks/whiteboard-01-dark.webp"
import whiteboard01Light from "@/public/blocks/whiteboard-01-light.webp"
import wireframe01Dark from "@/public/blocks/wireframe-01-dark.webp"
import wireframe01Light from "@/public/blocks/wireframe-01-light.webp"

import { type BlockSummary } from "./blocks"

type BlockPreviews = Record<"light" | "dark", StaticImageData>

export type GalleryBlock = BlockSummary & {
  previews: Record<keyof BlockPreviews, string>
}

// Static imports give recaptured previews a new URL for the image cache.
export const blockPreviews: Partial<Record<string, BlockPreviews>> = {
  "agent-01": { light: agent01Light, dark: agent01Dark },
  "assistant-01": { light: assistant01Light, dark: assistant01Dark },
  "billing-01": { light: billing01Light, dark: billing01Dark },
  "board-01": { light: board01Light, dark: board01Dark },
  "boards-01": { light: boards01Light, dark: boards01Dark },
  "auth-01": { light: auth01Light, dark: auth01Dark },
  "automation-01": { light: automation01Light, dark: automation01Dark },
  "calendar-app-01": { light: calendarApp01Light, dark: calendarApp01Dark },
  "copilot-01": { light: copilot01Light, dark: copilot01Dark },
  "diagram-01": { light: diagram01Light, dark: diagram01Dark },
  "finance-01": { light: finance01Light, dark: finance01Dark },
  "ide-01": { light: ide01Light, dark: ide01Dark },
  "landing-01": { light: landing01Light, dark: landing01Dark },
  "landing-02": { light: landing02Light, dark: landing02Dark },
  "landing-03": { light: landing03Light, dark: landing03Dark },
  "mail-01": { light: mail01Light, dark: mail01Dark },
  "members-01": { light: members01Light, dark: members01Dark },
  "messenger-01": { light: messenger01Light, dark: messenger01Dark },
  "onboarding-01": { light: onboarding01Light, dark: onboarding01Dark },
  "resource-timeline-01": {
    light: resourceTimeline01Light,
    dark: resourceTimeline01Dark,
  },
  "saas-01": { light: saas01Light, dark: saas01Dark },
  "settings-01": { light: settings01Light, dark: settings01Dark },
  "browser-01": { light: browser01Light, dark: browser01Dark },
  "sketch-01": { light: sketch01Light, dark: sketch01Dark },
  "social-01": { light: social01Light, dark: social01Dark },
  "studio-01": { light: studio01Light, dark: studio01Dark },
  "team-chat-01": { light: teamChat01Light, dark: teamChat01Dark },
  "video-01": { light: video01Light, dark: video01Dark },
  "whiteboard-01": { light: whiteboard01Light, dark: whiteboard01Dark },
  "wireframe-01": { light: wireframe01Light, dark: wireframe01Dark },
}
