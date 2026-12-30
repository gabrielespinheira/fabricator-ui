import * as React from "react"
import {
  CalendarIcon,
  ChevronRightIcon,
  CodeIcon,
  GlobeIcon,
  type IconComponent,
  KanbanIcon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  MailIcon,
  MessagesSquareIcon,
  RocketIcon,
  SettingsIcon,
  ShapesIcon,
  UsersRoundIcon,
  VideoIcon,
  WorkflowIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { Pressable, View } from "react-native"

// The Blocks tab: every screen block in the gallery's sections. A row opens
// the block as its own app (block-viewer.tsx).
import type { AppShellContentSize } from "@/registry/fabricator/shared/lib/app-shell-model"
import {
  AppShellContent,
  AppShellPageTitle,
} from "@/registry/native/ui/app-shell"
import { Badge } from "@/registry/native/ui/badge"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/registry/native/ui/item"
import { Text } from "@/registry/native/ui/text"

import { hasBlockScreen } from "./block-screens"
import {
  type BlockCategoryId,
  type DemoBlock,
  getBlockPath,
  getBlockSections,
} from "./catalog"

const SECTIONS = getBlockSections()

const CATEGORY_ICONS: Record<BlockCategoryId, IconComponent> = {
  dashboard: LayoutDashboardIcon,
  chat: MessagesSquareIcon,
  mail: MailIcon,
  calendar: CalendarIcon,
  projects: KanbanIcon,
  code: CodeIcon,
  video: VideoIcon,
  social: UsersRoundIcon,
  automation: WorkflowIcon,
  canvas: ShapesIcon,
  browser: GlobeIcon,
  settings: SettingsIcon,
  onboarding: RocketIcon,
  authentication: KeyRoundIcon,
}

function BlockRow({
  block,
  icon: Icon,
  isPhone,
  onOpen,
}: {
  block: DemoBlock
  icon: IconComponent
  isPhone: boolean
  onOpen: (href: string) => void
}) {
  const isReady = hasBlockScreen(block.name)
  return (
    <Item
      variant="muted"
      className={cn(
        isPhone ? "w-full" : "min-w-72 flex-1 basis-72",
        !isReady && "opacity-60"
      )}
      render={
        <Pressable
          role="link"
          disabled={!isReady}
          accessibilityHint={isReady ? "Opens it full screen" : undefined}
          onPress={() => onOpen(getBlockPath(block.name))}
        />
      }
    >
      <ItemMedia variant="icon">
        <Icon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>{block.title}</ItemTitle>
        <ItemDescription>{block.summary}</ItemDescription>
      </ItemContent>
      <ItemActions>
        {isReady ? <ChevronRightIcon /> : <Badge variant="outline">Soon</Badge>}
      </ItemActions>
    </Item>
  )
}

export function BlocksPage({
  contentSize,
  isPhone,
  onOpen,
  scrollY,
  onScrollY,
}: {
  contentSize: AppShellContentSize
  isPhone: boolean
  onOpen: (href: string) => void
  /** Where it was scrolled to: coming back from a block lands there again. */
  scrollY: number
  onScrollY: (y: number) => void
}) {
  return (
    <AppShellContent
      size={contentSize}
      contentContainerClassName="gap-8"
      contentOffset={{ x: 0, y: scrollY }}
      onScroll={(event) => onScrollY(event.nativeEvent.contentOffset.y)}
      scrollEventThrottle={64}
    >
      <View className="gap-2">
        <AppShellPageTitle>Blocks</AppShellPageTitle>
        <Text className="text-base text-muted-foreground">
          Fabricator&apos;s screen blocks, each running as its own app. Tap the
          bubble inside one to come back here, switch the theme or start it
          over.
        </Text>
      </View>
      {SECTIONS.map((section) => (
        <View key={section.id} className="gap-3">
          <Text
            role="heading"
            className="text-(length:--density-text-12) font-medium text-muted-foreground"
          >
            {section.title}
          </Text>
          <View className="flex-row flex-wrap gap-3">
            {section.data.map((block) => (
              <BlockRow
                key={block.name}
                block={block}
                icon={CATEGORY_ICONS[section.id]}
                isPhone={isPhone}
                onOpen={onOpen}
              />
            ))}
          </View>
        </View>
      ))}
    </AppShellContent>
  )
}
