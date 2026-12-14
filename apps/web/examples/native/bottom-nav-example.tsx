import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  BellIcon,
  HouseIcon,
  InboxIcon,
  LibraryIcon,
  SearchIcon,
  SettingsIcon,
  UserIcon,
} from "@fabricator-ui/icons-react-native"

import {
  BottomNav,
  BottomNavItem,
  BottomNavLink,
} from "@/registry/native/ui/bottom-nav"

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

function BottomNavExample() {
  const [active, setActive] = React.useState("Home")
  const [screen, setScreen] = React.useState("Inbox")
  const [badged, setBadged] = React.useState("Inbox")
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
