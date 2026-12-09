// Component demos rendered from the compiled native registry.
import * as React from "react"
import { NATIVE_EXAMPLES } from "@/examples/native/__index__"
import { ExampleScreenContext } from "@/examples/native/example"
import { ExternalLinkIcon, GlobeIcon } from "@fabricator-ui/icons-react-native"
import { Linking, View } from "react-native"
import Animated from "react-native-reanimated"

import { getExplorerSectionLabel } from "@/lib/component-explorer"
import { getComponentGroup } from "@/lib/component-groups"
import { useSurfaceAnimation } from "@/registry/native/lib/motion"
import {
  AppShellContent,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/registry/native/ui/empty"
import { Text } from "@/registry/native/ui/text"

import {
  getComponentDocsUrl,
  getComponentRelease,
  getComponentTitle,
  getDeferral,
} from "./component-model"
import { ReleaseBadge } from "./release-badge"

function PageTransition({
  pageKey,
  children,
}: {
  pageKey: string
  children: React.ReactNode
}) {
  const { entering } = useSurfaceAnimation("move", { translateX: 16 })
  return (
    <Animated.View key={pageKey} entering={entering} className="flex-1">
      {children}
    </Animated.View>
  )
}

function ComponentDemo({ name }: { name: string }) {
  const getExample = NATIVE_EXAMPLES[name]
  const Example = getExample?.()
  // The way back is in the header's breadcrumb. The title scrolls with the demo,
  // under the header, and takes the header's place once it's gone.
  const release = getComponentRelease(name)
  const heading = (
    <View className="gap-1">
      <AppShellPageTitle>{getComponentTitle(name)}</AppShellPageTitle>
      <View className="flex-row items-center gap-2">
        <Text className="text-sm text-muted-foreground">
          {getExplorerSectionLabel(name, getComponentGroup(name))}
        </Text>
        {release ? <ReleaseBadge release={release} /> : null}
      </View>
    </View>
  )
  const deferral = getDeferral(name)
  if (deferral) {
    // Listed from parity-exceptions.json until its port lands, so the explorer
    // shows every component the website has.
    return (
      <AppShellContent size="md" contentContainerClassName="gap-6">
        {heading}
        <Empty className="rounded-(--radius-surface) bg-card">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <GlobeIcon />
            </EmptyMedia>
            <EmptyTitle>Not on React Native yet</EmptyTitle>
            <EmptyDescription>{deferral.reason}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              variant="outline"
              onPress={() => void Linking.openURL(getComponentDocsUrl(name))}
            >
              See it on the web
              <ExternalLinkIcon />
            </Button>
          </EmptyContent>
        </Empty>
      </AppShellContent>
    )
  }
  if (!Example) {
    return (
      <AppShellContent size="md" contentContainerClassName="gap-6">
        {heading}
        <Text className="text-muted-foreground">No demo for {name}.</Text>
      </AppShellContent>
    )
  }
  return (
    <ExampleScreenContext value={{ Scroller: AppShellContent, heading }}>
      <Example />
    </ExampleScreenContext>
  )
}

/** One component demo, opened from its group in the sidebar. */
export function ComponentScreen({ name }: { name: string }) {
  return (
    <PageTransition pageKey={name}>
      <ComponentDemo name={name} />
    </PageTransition>
  )
}
