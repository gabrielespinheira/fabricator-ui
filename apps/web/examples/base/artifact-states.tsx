"use client"

import { ImageIcon, VideoIcon } from "lucide-react"

import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactTitle,
} from "@/styles/base-fabricator/ui/artifact"

// Each state composed by hand, all one size: queued, working, failed and
// waiting for approval. Denied work has nothing to show, so it is a line.
export function ArtifactStates() {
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
        status="error"
        aspectRatio="4 / 3"
        title="Poster"
        error={{ message: "The image service timed out" }}
        retry={() => {}}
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
            <VideoIcon />
          </ArtifactIcon>
          <ArtifactTitle />
        </ArtifactHeader>
        <ArtifactContent />
        <ArtifactNotice />
      </Artifact>
    </div>
  )
}
