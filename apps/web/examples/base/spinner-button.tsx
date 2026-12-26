import { Button } from "@/styles/base-fabricator/ui/button"

export function SpinnerButton() {
  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      <Button loading size="sm">
        Load more
      </Button>
      <Button variant="outline" loading size="sm">
        Sign in
      </Button>
      <Button variant="secondary" loading size="sm">
        Upload files
      </Button>
    </div>
  )
}
