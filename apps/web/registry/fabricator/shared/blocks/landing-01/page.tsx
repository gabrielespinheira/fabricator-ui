import { RelateChannel } from "@/registry/bases/__base__/blocks/landing-01/components/relate-channel"
import {
  RelateClosing,
  RelateFooter,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-closing"
import { RelateHeader } from "@/registry/bases/__base__/blocks/landing-01/components/relate-header"
import { RelateHero } from "@/registry/bases/__base__/blocks/landing-01/components/relate-hero"
import { RelateCustomers } from "@/registry/bases/__base__/blocks/landing-01/components/relate-logo"
import { RelatePipeline } from "@/registry/bases/__base__/blocks/landing-01/components/relate-pipeline"
import { RelatePricing } from "@/registry/bases/__base__/blocks/landing-01/components/relate-pricing"
import { RelateQuestions } from "@/registry/bases/__base__/blocks/landing-01/components/relate-questions"
import { RelateRecord } from "@/registry/bases/__base__/blocks/landing-01/components/relate-record"
import { RelateSupport } from "@/registry/bases/__base__/blocks/landing-01/components/relate-support"
import { RelateTheme } from "@/registry/bases/__base__/blocks/landing-01/components/relate-theme"

// Relate, a made-up CRM: a landing page whose product shots are the product.
// The words, people and numbers live in lib/relate-data; the brand's colour in
// components/relate-theme.
export default function LandingPage() {
  return (
    <RelateTheme>
      <RelateHeader />
      <main>
        <RelateHero />
        <RelateCustomers />
        <RelatePipeline />
        <RelateSupport />
        <RelateChannel />
        <RelateRecord />
        <RelatePricing />
        <RelateQuestions />
        <RelateClosing />
      </main>
      <RelateFooter />
    </RelateTheme>
  )
}
