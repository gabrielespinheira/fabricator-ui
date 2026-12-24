"use client"

import * as React from "react"
import type { Layout } from "react-resizable-panels"

import {
  Example,
  ExampleWrapper,
} from "@/registry/bases/base/components/example"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/registry/bases/base/ui/resizable"

export default function ResizableExample() {
  return (
    <ExampleWrapper>
      <ResizableHorizontal />
      <ResizableVertical />
      <ResizableWithHandle />
      <ResizableNested />
      <ResizableControlled />
    </ExampleWrapper>
  )
}

function ResizableHorizontal() {
  return (
    <Example title="Horizontal">
      <ResizablePanelGroup
        orientation="horizontal"
        className="h-60 rounded-(--radius-surface) bg-card shadow-surface-2"
      >
        <ResizablePanel defaultSize="25%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Inbox</span>
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize="75%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Q3 invoice</span>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </Example>
  )
}

function ResizableVertical() {
  return (
    <Example title="Vertical">
      <ResizablePanelGroup
        orientation="vertical"
        className="h-60 rounded-(--radius-surface) bg-card shadow-surface-2"
      >
        <ResizablePanel defaultSize="25%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Q3 invoice</span>
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize="75%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Reply</span>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </Example>
  )
}

function ResizableWithHandle() {
  return (
    <Example title="With Handle">
      <ResizablePanelGroup
        orientation="horizontal"
        className="h-60 rounded-(--radius-surface) bg-card shadow-surface-2"
      >
        <ResizablePanel defaultSize="25%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Inbox</span>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="75%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Q3 invoice</span>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </Example>
  )
}

function ResizableNested() {
  return (
    <Example title="Nested">
      <ResizablePanelGroup
        orientation="horizontal"
        className="h-60 rounded-(--radius-surface) bg-card shadow-surface-2"
      >
        <ResizablePanel defaultSize="50%">
          <div className="flex h-full items-center justify-center p-4 type-base">
            <span className="font-medium">Inbox</span>
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize="50%">
          <ResizablePanelGroup orientation="vertical">
            <ResizablePanel defaultSize="25%">
              <div className="flex h-full items-center justify-center p-4 type-base">
                <span className="font-medium">Q3 invoice</span>
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize="75%">
              <div className="flex h-full items-center justify-center p-4 type-base">
                <span className="font-medium">Reply</span>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </ResizablePanel>
      </ResizablePanelGroup>
    </Example>
  )
}

function ResizableControlled() {
  const [layout, setLayout] = React.useState<Layout>({})

  return (
    <Example title="Controlled">
      <ResizablePanelGroup
        orientation="horizontal"
        className="h-60 rounded-(--radius-surface) bg-card shadow-surface-2"
        onLayoutChange={setLayout}
      >
        <ResizablePanel defaultSize="30%" id="left" minSize="20%">
          <div className="flex h-full items-center justify-center p-4 type-base tabular-nums">
            <span className="font-medium">
              {Math.round(layout.left ?? 30)}%
            </span>
          </div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize="70%" id="right" minSize="30%">
          <div className="flex h-full items-center justify-center p-4 type-base tabular-nums">
            <span className="font-medium">
              {Math.round(layout.right ?? 70)}%
            </span>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </Example>
  )
}
