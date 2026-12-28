import Link from "next/link"

import { Button } from "@/styles/base-fabricator/ui/button"
import { TextMotion } from "@/styles/base-fabricator/ui/text-motion"
import { CopyCommand } from "@/app/(app)/blocks/_components/copy-command"

// The closing call to action: centred, one filled button, the command.
export function ClosingCta({ title, lead }: { title: string; lead: string }) {
  return (
    <section
      aria-labelledby="closing-title"
      className="flex flex-col items-center px-4 pt-12 pb-28 text-center sm:pt-16 sm:pb-36"
    >
      <h2
        id="closing-title"
        className="max-w-2xl text-[34px] leading-[1.1] font-semibold tracking-[calc(var(--font-tracking,1)*-0.02em)] text-balance sm:text-[44px]"
      >
        <TextMotion trigger="view" effect={["fade", "rise"]}>
          {title}
        </TextMotion>
      </h2>
      <p className="mt-4 max-w-[34rem] text-[15px] leading-relaxed text-balance text-muted-foreground sm:text-base/relaxed">
        {lead}
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button nativeButton={false} render={<Link href="/create" />}>
          Get started
        </Button>
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href="/docs" />}
        >
          Read the docs
        </Button>
      </div>
      <CopyCommand args="create my-app" className="mt-6" />
    </section>
  )
}
