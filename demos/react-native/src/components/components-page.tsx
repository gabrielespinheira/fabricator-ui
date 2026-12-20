import * as React from "react"
import { ChevronRightIcon } from "@fabricator-ui/icons-react-native"
import { Pressable, SectionList, View } from "react-native"

import type { AppShellContentSize } from "@/registry/fabricator/shared/lib/app-shell-model"
import {
  AppShellContent,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Item, ItemContent, ItemTitle } from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

import { EXPLORER_COMPONENTS } from "../nav"
import { COMPONENTS_HREF, getComponentSections } from "./component-model"
import { ReleaseBadge } from "./release-badge"

const SECTIONS = getComponentSections(EXPLORER_COMPONENTS)

export function ComponentsPage({
  contentSize,
  onOpen,
}: {
  contentSize: AppShellContentSize
  onOpen: (href: string) => void
}) {
  return (
    <SectionList
      sections={SECTIONS}
      keyExtractor={(component) => component.slug}
      stickySectionHeadersEnabled={false}
      renderScrollComponent={(props) => (
        <AppShellContent {...props} size={contentSize} />
      )}
      ListHeaderComponent={<AppShellPageTitle>Components</AppShellPageTitle>}
      renderSectionHeader={({ section }) => (
        <View className="pt-8 pb-2">
          <Text
            role="heading"
            className="text-(length:--density-text-12) font-medium text-muted-foreground"
          >
            {section.title}
          </Text>
        </View>
      )}
      renderItem={({ item }) => (
        <Item
          size="sm"
          className={item.slug === "record-view" ? "ms-4" : undefined}
          render={
            <Pressable
              role="link"
              onPress={() => onOpen(`${COMPONENTS_HREF}/${item.slug}`)}
            />
          }
        >
          <ItemContent>
            <ItemTitle>{item.title}</ItemTitle>
          </ItemContent>
          {item.release ? <ReleaseBadge release={item.release} /> : null}
          <ChevronRightIcon />
        </Item>
      )}
    />
  )
}
