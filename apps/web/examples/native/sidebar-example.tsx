import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  BoxIcon,
  CalendarIcon,
  EllipsisIcon,
  FileTextIcon,
  HomeIcon,
  InboxIcon,
  PlusIcon,
  RocketIcon,
  SettingsIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"
import { SafeAreaInsetsContext } from "react-native-safe-area-context"

import { Button } from "@/registry/native/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupActions,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuActions,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/registry/native/ui/sidebar"
import { Text } from "@/registry/native/ui/text"

// A demo's frame isn't the window, so it has no safe areas of its own.
const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 }

function Rows() {
  const [isSubOpen, setIsSubOpen] = React.useState(true)
  return (
    <>
      <SidebarHeader>
        <SidebarInput placeholder="Search" />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main</SidebarGroupLabel>
          <SidebarGroupAction accessibilityLabel="Add">
            <PlusIcon />
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive icon={HomeIcon} tooltip="Home">
                  Home
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton icon={InboxIcon} tooltip="Inbox">
                  Inbox
                </SidebarMenuButton>
                <SidebarMenuBadge>4</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton icon={CalendarIcon} tooltip="Calendar">
                  Calendar
                </SidebarMenuButton>
                <SidebarMenuAction accessibilityLabel="Calendar actions">
                  <EllipsisIcon />
                </SidebarMenuAction>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  icon={BoxIcon}
                  tooltip="Projects"
                  aria-expanded={isSubOpen}
                  onPress={() => setIsSubOpen(!isSubOpen)}
                >
                  Projects
                </SidebarMenuButton>
                <SidebarMenuActions showOnHover>
                  <SidebarMenuAction accessibilityLabel="New project">
                    <PlusIcon />
                  </SidebarMenuAction>
                  <SidebarMenuAction accessibilityLabel="Project actions">
                    <EllipsisIcon />
                  </SidebarMenuAction>
                </SidebarMenuActions>
                <SidebarMenuSub open={isSubOpen}>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton isActive icon={RocketIcon}>
                      Q4 launch
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton size="md">
                      Website
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                  <SidebarMenuSubItem>
                    <SidebarMenuSubButton size="sm">
                      Mobile app
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                </SidebarMenuSub>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator />
        <SidebarGroup collapsible>
          <SidebarGroupLabel>A group that collapses</SidebarGroupLabel>
          <SidebarGroupActions showOnHover>
            <SidebarGroupAction accessibilityLabel="Add">
              <PlusIcon />
            </SidebarGroupAction>
          </SidebarGroupActions>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton status="active">
                  Active dot
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton status="unread">
                  Unread dot
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton status="idle">Idle ring</SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton dot="ring">A dot alone</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Sizes and variants</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton size="sm" icon={FileTextIcon}>
                  Small
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton size="lg" icon={FileTextIcon}>
                  Large
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton variant="outline" icon={FileTextIcon}>
                  Outline
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton disabled icon={FileTextIcon}>
                  Disabled
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuSkeleton showIcon />
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuSkeleton />
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton icon={SettingsIcon} tooltip="Settings">
              Settings
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </>
  )
}

function PageState() {
  const { state, isMobile, openMobile } = useSidebar()
  return (
    <Text className="text-muted-foreground">
      {isMobile ? `Phone: ${openMobile ? "open" : "closed"}` : state}
    </Text>
  )
}

function Frame({
  children,
  ...props
}: React.ComponentProps<typeof SidebarProvider>) {
  return (
    <SafeAreaInsetsContext value={NO_INSETS}>
      {/* A hairline, so the app inside reads as its own window on the page. */}
      <View className="h-[520px] w-full overflow-hidden rounded-xl border border-border">
        <SidebarProvider {...props}>{children}</SidebarProvider>
      </View>
    </SafeAreaInsetsContext>
  )
}

function Page() {
  return (
    <SidebarInset>
      <View className="flex-row items-center gap-2 p-2">
        <SidebarTrigger />
        <PageState />
      </View>
      <View className="gap-3 px-4 pt-2">
        <Text className="text-xl font-semibold">Q4 launch</Text>
        {[0, 1, 2].map((row) => (
          <View key={row} className="h-20 rounded-xl bg-muted/50" />
        ))}
      </View>
    </SidebarInset>
  )
}

function SidebarExample() {
  const [isOpen, setIsOpen] = React.useState(true)
  return (
    <ExampleWrapper>
      <Example title="Phone: reveal behind the page" className="p-0">
        <Frame isMobile mobileSidebar="reveal">
          <Sidebar>
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
      </Example>
      <Example title="Phone: a sheet over the page" className="p-0">
        <Frame isMobile mobileSidebar="sheet">
          <Sidebar>
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
      </Example>
      <Example title="Tablet: collapses to icons" className="p-0">
        <Frame isMobile={false}>
          <Sidebar collapsible="icon">
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
      </Example>
      <Example title="Tablet: off-canvas, on the right" className="p-0">
        <Frame isMobile={false}>
          <Page />
          <Sidebar side="right" collapsible="offcanvas" bordered={false}>
            <Rows />
          </Sidebar>
        </Frame>
      </Example>
      <Example title="Tablet: floating" className="p-0">
        <Frame isMobile={false}>
          <Sidebar variant="floating" collapsible="icon">
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
      </Example>
      <Example title="Tablet: inset" className="p-0">
        <Frame isMobile={false}>
          <Sidebar variant="inset" collapsible="icon">
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
      </Example>
      <Example title="Tablet: controlled, never collapses" className="p-0">
        <Button variant="outline" onPress={() => setIsOpen(!isOpen)}>
          {isOpen ? "Collapse" : "Expand"}
        </Button>
        <Frame isMobile={false} open={isOpen} onOpenChange={setIsOpen}>
          <Sidebar>
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
        <Frame isMobile={false}>
          <Sidebar collapsible="none">
            <Rows />
          </Sidebar>
          <Page />
        </Frame>
      </Example>
    </ExampleWrapper>
  )
}

export { SidebarExample }
