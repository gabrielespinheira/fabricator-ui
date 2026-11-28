import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ImageIcon, PlayIcon } from "@fabricator-ui/icons-react-native"
import { Image, View } from "react-native"

import { Avatar, AvatarFallback } from "@/registry/native/ui/avatar"
import {
  Device,
  DevicePanel,
  useDeviceInsets,
} from "@/registry/native/ui/device"
import { Text } from "@/registry/native/ui/text"

const POSTER = "https://fabricator.sharphaw.com/media/sintel-trailer.jpg"
const OFFICE =
  "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=900&auto=format&fit=crop&q=80"

const TABS = [
  {
    value: "office",
    title: "Office",
    url: "acme.com/office",
    icon: <ImageIcon />,
  },
  { value: "watch", title: "Watch", url: "acme.com/watch", icon: <PlayIcon /> },
]

const THREADS = [
  { name: "Maya Chen", preview: "The launch deck is ready", time: "9:38" },
  { name: "Leo Martins", preview: "Shipped the onboarding flow", time: "9:12" },
  { name: "Ana Silva", preview: "Can we move standup to 10?", time: "8:47" },
  { name: "Noah Kim", preview: "Invoice #1042 is paid", time: "Mon" },
]

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
}

// Live components on a phone's screen, clear of the status bar and the home
// indicator through the device's insets. Sizes follow the phone's width, as
// the website's cqw units do.
function Inbox({ width }: { width: number }) {
  const insets = useDeviceInsets()
  const unit = width / 100
  return (
    <View
      className="flex-1"
      style={{
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingHorizontal: unit * 5,
        gap: unit * 4,
      }}
    >
      <Text
        className="font-semibold"
        style={{ fontSize: unit * 8, lineHeight: unit * 9 }}
      >
        Inbox
      </Text>
      {THREADS.map((thread) => (
        <View
          key={thread.name}
          className="flex-row items-center"
          style={{ gap: unit * 3 }}
        >
          <Avatar style={{ width: unit * 11, height: unit * 11 }}>
            <AvatarFallback>
              <Text style={{ fontSize: unit * 3.6, lineHeight: unit * 4.4 }}>
                {getInitials(thread.name)}
              </Text>
            </AvatarFallback>
          </Avatar>
          <View className="min-w-0 flex-1">
            <Text
              numberOfLines={1}
              className="font-medium"
              style={{ fontSize: unit * 4.2, lineHeight: unit * 5.2 }}
            >
              {thread.name}
            </Text>
            <Text
              numberOfLines={1}
              className="text-muted-foreground"
              style={{ fontSize: unit * 3.7, lineHeight: unit * 4.6 }}
            >
              {thread.preview}
            </Text>
          </View>
          <Text
            className="text-muted-foreground tabular-nums"
            style={{ fontSize: unit * 3.4, lineHeight: unit * 4.2 }}
          >
            {thread.time}
          </Text>
        </View>
      ))}
    </View>
  )
}

function Phone({
  variant,
  time,
}: {
  variant: "iphone" | "android"
  time?: string
}) {
  const [width, setWidth] = React.useState(0)
  return (
    <View
      className="flex-1"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <Device variant={variant} time={time}>
        <Inbox width={width} />
      </Device>
    </View>
  )
}

function Picture({
  src,
  alt,
  ratio,
}: {
  src: string
  alt: string
  ratio: number
}) {
  return (
    <Image
      src={src}
      alt={alt}
      className="w-full"
      style={{ aspectRatio: ratio }}
    />
  )
}

function DeviceExample() {
  return (
    <ExampleWrapper>
      <Example title="Phones">
        <View className="w-full flex-row gap-6">
          <Phone variant="iphone" />
          <Phone variant="android" time="12:30" />
        </View>
      </Example>
      <Example title="Tablet">
        <Device variant="ipad">
          <Image
            src={OFFICE}
            alt="An office with plants by the window"
            className="size-full"
          />
        </Device>
      </Example>
      <Example title="Status bar off for a screenshot">
        <View className="w-1/2">
          <Device variant="iphone" showStatusBar={false}>
            <Image src={POSTER} alt="Sintel's poster" className="size-full" />
          </Device>
        </View>
      </Example>
      <Example title="Safari">
        <Device variant="safari" url="acme.com/watch">
          <Picture src={POSTER} alt="Sintel's poster" ratio={16 / 9} />
        </Device>
      </Example>
      <Example title="Chrome">
        <Device
          variant="chrome"
          url="https://acme.com/office"
          title="Office · Acme"
        >
          <Picture
            src={OFFICE}
            alt="An office with plants by the window"
            ratio={3 / 2}
          />
        </Device>
      </Example>
      <Example title="Tabs">
        <Device variant="chrome" tabs={TABS} defaultValue="office">
          <DevicePanel value="office">
            <Picture
              src={OFFICE}
              alt="An office with plants by the window"
              ratio={3 / 2}
            />
          </DevicePanel>
          <DevicePanel value="watch">
            <Picture src={POSTER} alt="Sintel's poster" ratio={3 / 2} />
          </DevicePanel>
        </Device>
        <Device variant="safari" tabs={TABS} defaultValue="watch">
          <DevicePanel value="office">
            <Picture
              src={OFFICE}
              alt="An office with plants by the window"
              ratio={3 / 2}
            />
          </DevicePanel>
          <DevicePanel value="watch">
            <Picture src={POSTER} alt="Sintel's poster" ratio={3 / 2} />
          </DevicePanel>
        </Device>
      </Example>
      <Example title="Windows">
        <Device variant="windows" title="Acme Photos">
          <Picture
            src={OFFICE}
            alt="An office with plants by the window"
            ratio={3 / 2}
          />
        </Device>
      </Example>
    </ExampleWrapper>
  )
}

export { DeviceExample }
