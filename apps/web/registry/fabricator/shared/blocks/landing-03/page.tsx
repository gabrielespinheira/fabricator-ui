import {
  DetourClosing,
  DetourFooter,
  DetourPrice,
  DetourQuestions,
} from "@/registry/bases/__base__/blocks/landing-03/components/detour-closing"
import { DetourDates } from "@/registry/bases/__base__/blocks/landing-03/components/detour-dates"
import { DetourFriends } from "@/registry/bases/__base__/blocks/landing-03/components/detour-friends"
import { DetourHero } from "@/registry/bases/__base__/blocks/landing-03/components/detour-hero"
import { DetourOffline } from "@/registry/bases/__base__/blocks/landing-03/components/detour-offline"
import { DetourTheme } from "@/registry/bases/__base__/blocks/landing-03/components/detour-theme"

// Detour, a made-up trip planner: a landing page where the visitor spoils the
// day and watches it recover. The planning lives in lib/detour-model, the
// words and places in lib/detour-data and the colours in components/detour-theme.
export default function LandingPage() {
  return (
    <DetourTheme>
      <main>
        <DetourHero />
        <DetourDates />
        <DetourFriends />
        <DetourOffline />
        <DetourPrice />
        <DetourQuestions />
        <DetourClosing />
      </main>
      <DetourFooter />
    </DetourTheme>
  )
}
