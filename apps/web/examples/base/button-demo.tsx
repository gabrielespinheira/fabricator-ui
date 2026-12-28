import { ArrowUpIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"

export default function ButtonDemo() {
  return (
    <div className="flex flex-wrap items-center gap-(--density-gap-8) md:flex-row">
      <Button variant="outline">Button</Button>
      <Button variant="outline" size="icon" aria-label="Submit">
        <ArrowUpIcon />
      </Button>
    </div>
  )
}
