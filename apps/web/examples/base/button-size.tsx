import { ArrowUpRightIcon, PlusIcon } from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"

export default function ButtonSize() {
  return (
    <div className="flex flex-col items-start gap-(--density-gap-32) sm:flex-row">
      <div className="flex items-start gap-(--density-gap-8)">
        <Button size="xs" variant="outline">
          <PlusIcon data-icon="inline-start" />
          Extra Small
        </Button>
        <Button size="icon-xs" aria-label="Submit" variant="outline">
          <ArrowUpRightIcon />
        </Button>
      </div>
      <div className="flex items-start gap-(--density-gap-8)">
        <Button size="sm" variant="outline">
          <PlusIcon data-icon="inline-start" />
          Small
        </Button>
        <Button size="icon-sm" aria-label="Submit" variant="outline">
          <ArrowUpRightIcon />
        </Button>
      </div>
      <div className="flex items-start gap-(--density-gap-8)">
        <Button variant="outline">
          <PlusIcon data-icon="inline-start" />
          Default
        </Button>
        <Button size="icon" aria-label="Submit" variant="outline">
          <ArrowUpRightIcon />
        </Button>
      </div>
      <div className="flex items-start gap-(--density-gap-8)">
        <Button variant="outline" size="lg">
          <PlusIcon data-icon="inline-start" />
          Large
        </Button>
        <Button size="icon-lg" aria-label="Submit" variant="outline">
          <ArrowUpRightIcon />
        </Button>
      </div>
    </div>
  )
}
