import { ArrowUpIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"

export default function ButtonRounded() {
  return (
    <div className="flex gap-(--density-gap-8)">
      <Button className="rounded-full">Get Started</Button>
      <Button
        variant="outline"
        size="icon"
        className="rounded-full"
        aria-label="Submit"
      >
        <ArrowUpIcon />
      </Button>
    </div>
  )
}
