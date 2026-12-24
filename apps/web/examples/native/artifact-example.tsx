import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ImageIcon, VideoIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  Artifact,
  ArtifactContent,
  ArtifactDescription,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactTitle,
  ArtifactVersions,
} from "@/registry/native/ui/artifact"

const HUES = ["#f3b27a", "#7aa2f3", "#7fd3a1"]

// Every state of one card, composed by hand: queued, working, done with
// versions, failed with Retry, denied, and waiting for approval.
function ArtifactExample() {
  const [version, setVersion] = React.useState(3)
  const [failed, setFailed] = React.useState(true)
  React.useEffect(() => {
    if (failed) return
    const timer = setTimeout(() => setFailed(true), 2500)
    return () => clearTimeout(timer)
  }, [failed])
  return (
    <ExampleWrapper fit>
      <Example title="Queued and working">
        <View className="gap-3 self-stretch">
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
        </View>
      </Example>
      <Example title="Versions">
        <Artifact
          status="success"
          aspectRatio="4 / 3"
          title="Poster"
          artifact={{ key: "poster", version, versions: 3, select: setVersion }}
          className="self-stretch"
        >
          <ArtifactHeader>
            <ArtifactIcon>
              <ImageIcon />
            </ArtifactIcon>
            <ArtifactTitle />
            <ArtifactVersions />
          </ArtifactHeader>
          <ArtifactContent>
            <View
              className="size-full"
              style={{ backgroundColor: HUES[version - 1] }}
            />
          </ArtifactContent>
        </Artifact>
      </Example>
      <Example title="Failed, denied and waiting">
        <View className="gap-3 self-stretch">
          <Artifact
            status={failed ? "error" : "running"}
            aspectRatio="4 / 3"
            title="Poster"
            error={{ message: "The image service timed out" }}
            progress={failed ? undefined : { label: "Generating", value: 0.1 }}
            retry={() => setFailed(false)}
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
            aspectRatio="16 / 9"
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
        </View>
      </Example>
    </ExampleWrapper>
  )
}

export { ArtifactExample }
