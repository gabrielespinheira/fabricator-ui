"use client"

import * as React from "react"

import { Button } from "@/styles/base-fabricator/ui/button"

export default function ButtonLoading() {
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    if (!isSaving) return
    const timer = setTimeout(() => setIsSaving(false), 1600)
    return () => clearTimeout(timer)
  }, [isSaving])

  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      <div className="flex gap-(--density-gap-8)">
        <Button loading={isSaving} onClick={() => setIsSaving(true)}>
          Save changes
        </Button>
        <Button variant="outline">Cancel</Button>
      </div>
      <div className="flex gap-(--density-gap-8)">
        <Button variant="outline" loading>
          Generate
        </Button>
        <Button variant="secondary" loading>
          Download
        </Button>
        <Button variant="destructive" loading>
          Delete
        </Button>
      </div>
    </div>
  )
}
