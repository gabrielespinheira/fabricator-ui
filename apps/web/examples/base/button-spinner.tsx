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
    <div className="flex flex-col items-center gap-4">
      <div className="flex gap-2">
        <Button loading={isSaving} onClick={() => setIsSaving(true)}>
          Save changes
        </Button>
        <Button variant="outline">Cancel</Button>
      </div>
      <div className="flex gap-2">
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
