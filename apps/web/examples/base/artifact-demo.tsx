"use client"

import * as React from "react"
import { ImageIcon } from "lucide-react"

import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactTitle,
  ArtifactVersions,
} from "@/styles/base-fabricator/ui/artifact"

const HUES = [30, 220, 140]

// Every state composed by hand, all one size: queued, working, done with
// versions, failed with Try again, waiting for approval, and denied.
export function ArtifactDemo() {
  const [version, setVersion] = React.useState(3)
  const [failed, setFailed] = React.useState(true)
  const hue = HUES[version - 1]!
  return (
    <div className="grid w-full max-w-3xl grid-cols-1 items-start gap-(--density-gap-16) sm:grid-cols-2 lg:grid-cols-3">
      <Artifact
        status="pending"
        aspectRatio="4 / 3"
        progress={{ position: 2 }}
        title="Poster"
      >
        <ArtifactHeader>
          <ArtifactIcon>
            <ImageIcon />
          </ArtifactIcon>
          <ArtifactTitle />
          <ArtifactDescription />
        </ArtifactHeader>
        <ArtifactContent />
      </Artifact>
      <Artifact
        status="running"
        aspectRatio="4 / 3"
        progress={{ label: "Generating", value: 0.4 }}
        title="Poster"
      >
        <ArtifactHeader>
          <ArtifactIcon>
            <ImageIcon />
          </ArtifactIcon>
          <ArtifactTitle />
          <ArtifactDescription />
        </ArtifactHeader>
        <ArtifactContent />
      </Artifact>
      <Artifact
        status="success"
        aspectRatio="4 / 3"
        title="Poster"
        artifact={{ key: "poster", version, versions: 3, select: setVersion }}
      >
        <ArtifactHeader>
          <ArtifactIcon>
            <ImageIcon />
          </ArtifactIcon>
          <ArtifactTitle />
          <ArtifactVersions />
        </ArtifactHeader>
        <ArtifactContent>
          <div
            className="size-full"
            style={{
              background: `linear-gradient(160deg, oklch(0.78 0.12 ${hue}), oklch(0.42 0.16 ${hue + 40}))`,
            }}
          />
        </ArtifactContent>
      </Artifact>
      <Artifact
        status={failed ? "error" : "running"}
        aspectRatio="4 / 3"
        title="Poster"
        error={{ message: "The image service timed out" }}
        progress={failed ? undefined : { label: "Generating", value: 0.1 }}
        retry={() => {
          setFailed(false)
          window.setTimeout(() => setFailed(true), 2500)
        }}
      >
        <ArtifactHeader>
          <ArtifactIcon>
            <ImageIcon />
          </ArtifactIcon>
          <ArtifactTitle />
          <ArtifactDescription />
        </ArtifactHeader>
        <ArtifactContent />
        <ArtifactNotice />
      </Artifact>
      <Artifact status="skipped" approval="denied" title="Poster">
        <ArtifactHeader>
          <ArtifactIcon>
            <ImageIcon />
          </ArtifactIcon>
          <ArtifactTitle />
        </ArtifactHeader>
        <ArtifactNotice />
      </Artifact>
      <Artifact
        status="pending"
        approval="requested"
        title="Launch film"
        aspectRatio="4 / 3"
      >
        <ArtifactHeader>
          <ArtifactIcon>
            <ImageIcon />
          </ArtifactIcon>
          <ArtifactTitle />
        </ArtifactHeader>
        <ArtifactContent />
        <ArtifactNotice />
      </Artifact>
    </div>
  )
}
