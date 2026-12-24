import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/native/ui/resizable"
import { Text } from "@/registry/native/ui/text"

function Pane({ children }: { children: string }) {
  return (
    <View className="h-full items-center justify-center p-1">
      <Text numberOfLines={1} className="font-medium">
        {children}
      </Text>
    </View>
  )
}

function ResizableExample() {
  const [inbox, setInbox] = React.useState(25)
  return (
    <ExampleWrapper>
      <Example title="Nested" className="items-stretch">
        <ResizablePanelGroup
          orientation="horizontal"
          className="h-52 rounded-(--radius-surface) bg-card shadow-surface-2"
        >
          <ResizablePanel defaultSize="50%">
            <Pane>Inbox</Pane>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize="50%">
            <ResizablePanelGroup orientation="vertical">
              <ResizablePanel defaultSize="25%">
                <Pane>Q3 invoice</Pane>
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize="75%">
                <Pane>Reply</Pane>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Example>
      <Example title="Limits, and reading the size" className="items-stretch">
        <ResizablePanelGroup
          orientation="horizontal"
          className="h-40 rounded-(--radius-surface) bg-card shadow-surface-2"
        >
          <ResizablePanel
            defaultSize="25%"
            minSize="15%"
            maxSize="60%"
            onResize={(size) => setInbox(Math.round(size.asPercentage))}
          >
            <Pane>Inbox</Pane>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel>
            <Pane>Q3 invoice</Pane>
          </ResizablePanel>
        </ResizablePanelGroup>
        <Text className="text-muted-foreground">Inbox at {inbox}%</Text>
      </Example>
      <Example title="Vertical, without a grip" className="items-stretch">
        <ResizablePanelGroup
          orientation="vertical"
          className="h-52 rounded-(--radius-surface) bg-card shadow-surface-2"
        >
          <ResizablePanel defaultSize="25%">
            <Pane>Q3 invoice</Pane>
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel defaultSize="75%">
            <Pane>Reply</Pane>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Example>
      <Example title="Cards, with a gutter" className="items-stretch">
        <ResizablePanelGroup orientation="horizontal" className="h-56">
          <ResizablePanel defaultSize="40%" minSize="30%" className="p-1">
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Inbox</CardTitle>
                <CardDescription>12 unread</CardDescription>
              </CardHeader>
            </Card>
          </ResizablePanel>
          <ResizableHandle variant="gutter" withHandle />
          <ResizablePanel defaultSize="60%" minSize="30%" className="p-1">
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Q3 invoice</CardTitle>
                <CardDescription>From Mara Lindqvist</CardDescription>
              </CardHeader>
              <CardContent>
                <Text className="text-muted-foreground">
                  Payment is due on the 30th.
                </Text>
              </CardContent>
            </Card>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Example>
      <Example title="Disabled" className="items-stretch">
        <ResizablePanelGroup
          orientation="horizontal"
          disabled
          className="h-32 rounded-(--radius-surface) bg-card shadow-surface-2"
        >
          <ResizablePanel>
            <Pane>Inbox</Pane>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel>
            <Pane>Q3 invoice</Pane>
          </ResizablePanel>
        </ResizablePanelGroup>
      </Example>
    </ExampleWrapper>
  )
}

export { ResizableExample }
