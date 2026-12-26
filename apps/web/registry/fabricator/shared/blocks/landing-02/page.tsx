import { AlderAbroad } from "@/registry/bases/__base__/blocks/landing-02/components/alder-abroad"
import { AlderAccounts } from "@/registry/bases/__base__/blocks/landing-02/components/alder-accounts"
import {
  AlderClosing,
  AlderFooter,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-closing"
import { AlderControl } from "@/registry/bases/__base__/blocks/landing-02/components/alder-control"
import { AlderHeader } from "@/registry/bases/__base__/blocks/landing-02/components/alder-header"
import { AlderHero } from "@/registry/bases/__base__/blocks/landing-02/components/alder-hero"
import {
  AlderPlans,
  AlderQuestions,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-plans"
import { AlderPots } from "@/registry/bases/__base__/blocks/landing-02/components/alder-pots"
import { AlderTheme } from "@/registry/bases/__base__/blocks/landing-02/components/alder-theme"

// Alder, a made-up bank: a landing page where every claim is something to try.
// The words, rates and plans live in lib/alder-data, the arithmetic in
// lib/alder-model and the brand's colours in components/alder-theme.
export default function LandingPage() {
  return (
    <AlderTheme>
      <AlderHeader />
      <main>
        <AlderHero />
        <AlderAbroad />
        <AlderPots />
        <AlderAccounts />
        <AlderControl />
        <AlderPlans />
        <AlderQuestions />
        <AlderClosing />
      </main>
      <AlderFooter />
    </AlderTheme>
  )
}
