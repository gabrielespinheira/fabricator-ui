import { relateIcons } from "@/registry/bases/__base__/blocks/landing-01/components/relate-icons"
import { RelateStory } from "@/registry/bases/__base__/blocks/landing-01/components/relate-story"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  TextMotion,
  TextMotionGroup,
} from "@/registry/bases/__base__/ui/text-motion"

export function RelateHero() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="mx-auto flex w-full max-w-[1320px] flex-col items-center px-5 pt-12 pb-16 sm:px-6 sm:pt-14 sm:pb-20"
    >
      <TextMotionGroup className="flex flex-col items-center gap-(--density-gap-24) text-center">
        <h1
          id="hero-title"
          className="max-w-[15ch] text-[44px] leading-[0.98] font-semibold tracking-[-0.045em] text-balance sm:text-[72px] lg:text-[84px]"
        >
          <TextMotion by="word" effect={["fade", "rise"]}>
            The CRM that’s in on the conversation
          </TextMotion>
        </h1>
        <p className="max-w-[36rem] text-[17px] leading-relaxed text-pretty text-muted-foreground sm:text-[19px]">
          <TextMotion by="text" effect="fade">
            Relate keeps support chat, team messages and your pipeline on one
            customer record. Everyone sees what was asked, who answered and what
            it’s worth.
          </TextMotion>
        </p>
      </TextMotionGroup>
      <div className="mt-7 flex flex-wrap justify-center gap-(--density-gap-12)">
        <Button size="lg" nativeButton={false} render={<a href="#pricing" />}>
          Start free for 14 days
        </Button>
        <Button
          size="lg"
          variant="outline"
          nativeButton={false}
          render={<a href="#pipeline" />}
        >
          Try the pipeline
          {relateIcons.arrowRight}
        </Button>
      </div>
      <RelateStory />
    </section>
  )
}
