// A docs reference page (an App Shell part, an Advanced reference), opened from
// the sidebar: what it is, its component's demo, and the full page online.
import * as React from "react"
import { ExternalLinkIcon } from "@fabricator-ui/icons-react-native"
import { Linking, View } from "react-native"

import {
  AppShellContent,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

import { COMPONENTS_HREF, getComponentTitle } from "./component-model"
import { getReferenceUrl, type getReference } from "./reference-model"
import { ReleaseBadge } from "./release-badge"

export function ReferenceScreen({
  reference,
  onOpen,
}: {
  reference: NonNullable<ReturnType<typeof getReference>>
  onOpen: (href: string) => void
}) {
  const componentTitle = getComponentTitle(reference.component)
  return (
    <AppShellContent size="md" contentContainerClassName="gap-6">
      <View className="gap-1">
        <AppShellPageTitle>{reference.title}</AppShellPageTitle>
        <View className="flex-row items-center gap-2">
          <Text className="text-sm text-muted-foreground">
            {componentTitle} reference
          </Text>
          {reference.release ? (
            <ReleaseBadge release={reference.release} />
          ) : null}
        </View>
      </View>
      <Text className="text-base">{reference.description}</Text>
      <View className="flex-row flex-wrap gap-2">
        <Button
          onPress={() => onOpen(`${COMPONENTS_HREF}/${reference.component}`)}
        >
          {`Open the ${componentTitle} demo`}
        </Button>
        <Button
          variant="outline"
          onPress={() => void Linking.openURL(getReferenceUrl(reference.url))}
        >
          Read it on the web
          <ExternalLinkIcon />
        </Button>
      </View>
    </AppShellContent>
  )
}
