import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  ArchiveIcon,
  ArrowLeftIcon,
  BellIcon,
  CalendarIcon,
  CheckIcon,
  HouseIcon,
  InboxIcon,
  LibraryIcon,
  MailOpenIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
  ShareIcon,
  ShoppingBagIcon,
  StarIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import {
  BottomNav,
  BottomNavAccessory,
  BottomNavAction,
  BottomNavGroup,
  BottomNavItem,
  BottomNavLink,
  BottomNavSearch,
  BottomNavSpacer,
} from "@/registry/native/ui/bottom-nav"
import { Button } from "@/registry/native/ui/button"
import { Text } from "@/registry/native/ui/text"

const TABS = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Search", icon: <SearchIcon /> },
  { label: "Activity", icon: <BellIcon /> },
  { label: "Profile", icon: <UserIcon /> },
]

const BADGED_TABS = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Search", icon: <SearchIcon /> },
  { label: "Inbox", icon: <InboxIcon />, badge: 3 },
  { label: "Activity", icon: <BellIcon />, badge: true },
  { label: "Profile", icon: <UserIcon /> },
]

const ICON_TABS = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Inbox", icon: <InboxIcon />, badge: 12 },
  { label: "Calendar", icon: <CalendarIcon /> },
  { label: "Activity", icon: <BellIcon />, badge: true },
  { label: "Profile", icon: <UserIcon /> },
]

const PLACES = [
  { label: "Home", icon: <HouseIcon /> },
  { label: "Library", icon: <LibraryIcon /> },
  { label: "Activity", icon: <BellIcon /> },
]

function SearchBar() {
  const [active, setActive] = React.useState("Home")
  return (
    <BottomNav accessibilityLabel="Main">
      {PLACES.map((tab) => (
        <BottomNavItem
          key={tab.label}
          label={tab.label}
          icon={tab.icon}
          active={active === tab.label}
          onPress={() => setActive(tab.label)}
        />
      ))}
      <BottomNavSearch label="Search files" />
    </BottomNav>
  )
}

function ActionBars() {
  const [isLiked, setIsLiked] = React.useState(false)
  const [count, setCount] = React.useState(1)
  return (
    <View className="gap-6 self-stretch">
      <BottomNav accessibilityLabel="Recipe actions">
        <BottomNavAction icon={<ArrowLeftIcon />} label="Back" />
        <BottomNavSpacer />
        <BottomNavGroup>
          <BottomNavAction
            icon={<StarIcon />}
            label="Favourite"
            accessibilityState={{ selected: isLiked }}
            onPress={() => setIsLiked((value) => !value)}
          />
          <BottomNavAction icon={<ShareIcon />} label="Share" />
          <BottomNavAction icon={<PlusIcon />} label="Add to list" />
        </BottomNavGroup>
      </BottomNav>
      <BottomNav accessibilityLabel="Basket">
        <BottomNavGroup>
          <BottomNavAction
            label="Remove one"
            showLabel
            disabled={count === 0}
            onPress={() => setCount((value) => Math.max(value - 1, 0))}
          />
          <BottomNavAction
            label="Add one"
            showLabel
            onPress={() => setCount((value) => value + 1)}
          />
        </BottomNavGroup>
        <BottomNavSpacer />
        <BottomNavAction
          icon={<ShoppingBagIcon />}
          label="Basket"
          badge={count}
          prominent
        />
      </BottomNav>
    </View>
  )
}

function SceneBar() {
  const [active, setActive] = React.useState("Home")
  const [selected, setSelected] = React.useState(0)
  const [isSelecting, setIsSelecting] = React.useState(false)
  const finish = () => {
    setIsSelecting(false)
    setSelected(0)
  }
  return (
    <View className="items-center gap-6 self-stretch">
      <View className="flex-row gap-2">
        <Button
          variant="outline"
          onPress={() => (isSelecting ? finish() : setIsSelecting(true))}
        >
          <Text>{isSelecting ? "Cancel" : "Select"}</Text>
        </Button>
        {isSelecting ? (
          <Button
            variant="outline"
            onPress={() => setSelected((value) => value + 1)}
          >
            <Text>Pick one</Text>
          </Button>
        ) : null}
      </View>
      <BottomNav accessibilityLabel={isSelecting ? "Selection" : "Main"}>
        {isSelecting
          ? [
              <BottomNavAction
                key="done"
                icon={<CheckIcon />}
                label="Done"
                showLabel
                onPress={finish}
              />,
              <BottomNavSpacer key="spacer" />,
              <BottomNavGroup key="actions">
                <BottomNavAction
                  icon={<MailOpenIcon />}
                  label="Mark as read"
                  disabled={selected === 0}
                  onPress={finish}
                />
                <BottomNavAction
                  icon={<ArchiveIcon />}
                  label="Archive"
                  badge={selected}
                  disabled={selected === 0}
                  onPress={finish}
                />
              </BottomNavGroup>,
            ]
          : PLACES.map((tab) => (
              <BottomNavItem
                key={tab.label}
                label={tab.label}
                icon={tab.icon}
                active={active === tab.label}
                onPress={() => setActive(tab.label)}
              />
            ))}
      </BottomNav>
    </View>
  )
}

function AccessoryBar() {
  const [active, setActive] = React.useState("Home")
  const [isPlaying, setIsPlaying] = React.useState(true)
  const [isMinimized, setIsMinimized] = React.useState(false)
  return (
    // The bar sits at the bottom, as in an app: minimizing closes its height
    // from the top.
    <View className="h-56 items-center justify-between gap-6 self-stretch">
      <Button
        variant="outline"
        onPress={() => setIsMinimized((value) => !value)}
      >
        <Text>{isMinimized ? "Expand the bar" : "Minimize the bar"}</Text>
      </Button>
      <BottomNav
        accessibilityLabel="Music"
        minimized={isMinimized}
        onMinimizedChange={setIsMinimized}
      >
        <BottomNavAccessory>
          <View className="size-8 shrink-0 rounded-full bg-muted" />
          <Text className="min-w-0 flex-1 font-medium" numberOfLines={1}>
            Morning Light
          </Text>
          <Button
            variant="ghost"
            size="icon"
            accessibilityLabel={isPlaying ? "Pause" : "Play"}
            onPress={() => setIsPlaying((value) => !value)}
          >
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </Button>
        </BottomNavAccessory>
        {PLACES.map((tab) => (
          <BottomNavItem
            key={tab.label}
            label={tab.label}
            icon={tab.icon}
            active={active === tab.label}
            onPress={() => setActive(tab.label)}
          />
        ))}
        <BottomNavSearch label="Search music" />
      </BottomNav>
    </View>
  )
}

function BottomNavExample() {
  const [active, setActive] = React.useState("Home")
  const [named, setNamed] = React.useState("Home")
  const [screen, setScreen] = React.useState("Inbox")
  const [badged, setBadged] = React.useState("Inbox")
  const [iconed, setIconed] = React.useState("Home")
  return (
    <ExampleWrapper>
      <Example title="Tabs">
        <BottomNav accessibilityLabel="Main">
          {TABS.map((tab) => (
            <BottomNavItem
              key={tab.label}
              label={tab.label}
              icon={tab.icon}
              active={active === tab.label}
              onPress={() => setActive(tab.label)}
            />
          ))}
        </BottomNav>
      </Example>
      <Example title="Search">
        <SearchBar />
      </Example>
      <Example title="Actions">
        <ActionBars />
      </Example>
      <Example title="Scenes">
        <SceneBar />
      </Example>
      <Example title="Accessory and minimize">
        <AccessoryBar />
      </Example>
      <Example title="Every name">
        <BottomNav accessibilityLabel="Main" labels="always">
          {TABS.map((tab) => (
            <BottomNavItem
              key={tab.label}
              label={tab.label}
              icon={tab.icon}
              active={named === tab.label}
              onPress={() => setNamed(tab.label)}
            />
          ))}
        </BottomNav>
      </Example>
      <Example title="Icons only">
        <BottomNav accessibilityLabel="Planner" labels="never">
          {ICON_TABS.map((tab) => (
            <BottomNavItem
              key={tab.label}
              label={tab.label}
              icon={tab.icon}
              badge={tab.badge}
              active={iconed === tab.label}
              onPress={() => setIconed(tab.label)}
            />
          ))}
          <BottomNavSearch label="Search plans" />
        </BottomNav>
      </Example>
      <Example title="Badges">
        <BottomNav accessibilityLabel="Inbox">
          {BADGED_TABS.map((tab) => (
            <BottomNavItem
              key={tab.label}
              label={tab.label}
              icon={tab.icon}
              badge={tab.badge}
              active={badged === tab.label}
              onPress={() => setBadged(tab.label)}
            />
          ))}
        </BottomNav>
      </Example>
      <Example title="Links to screens">
        <BottomNav accessibilityLabel="Mail">
          <BottomNavLink
            label="Inbox"
            icon={<InboxIcon />}
            active={screen === "Inbox"}
            onPress={() => setScreen("Inbox")}
          />
          <BottomNavLink
            label="Shared playlists"
            icon={<LibraryIcon />}
            active={screen === "Shared playlists"}
            onPress={() => setScreen("Shared playlists")}
          />
          <BottomNavLink
            label="Settings"
            icon={<SettingsIcon />}
            active={screen === "Settings"}
            onPress={() => setScreen("Settings")}
          />
        </BottomNav>
      </Example>
      <Example title="Disabled tab">
        <BottomNav accessibilityLabel="Account">
          <BottomNavItem label="Home" icon={<HouseIcon />} active />
          <BottomNavItem label="Activity" icon={<BellIcon />} disabled />
          <BottomNavItem label="Profile" icon={<UserIcon />} />
        </BottomNav>
      </Example>
    </ExampleWrapper>
  )
}

export { BottomNavExample }
