"use client"

import * as React from "react"

import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/styles/base-fabricator/ui/progress"

export function ProgressShowcase() {
  const [upload, setUpload] = React.useState(24)

  React.useEffect(() => {
    const timer = setInterval(() => {
      setUpload((current) => (current >= 100 ? 8 : current + 8))
    }, 900)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="flex w-full max-w-xs flex-col gap-6">
      <Progress value={upload}>
        <ProgressLabel>Uploading assets</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Progress value={72}>
        <ProgressLabel>Storage</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Progress value={100}>
        <ProgressLabel>Onboarding</ProgressLabel>
        <ProgressValue />
      </Progress>
    </div>
  )
}
