"use client"

import * as React from "react"

import {
  AppShell,
  AppShellContent,
  AppShellHeader,
  AppShellMain,
} from "@/styles/base-fabricator/ui/app-shell"
import { Button } from "@/styles/base-fabricator/ui/button"
import {
  FileTree,
  type FileTreeNode,
} from "@/styles/base-fabricator/ui/file-tree"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInput,
  SidebarRail,
} from "@/styles/base-fabricator/ui/sidebar"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/styles/base-fabricator/ui/tabs"

const files: FileTreeNode[] = [
  {
    id: "src",
    name: "src",
    children: [
      {
        id: "src/billing",
        name: "billing",
        children: [
          { id: "src/billing/credit.ts", name: "credit.ts" },
          { id: "src/billing/invoice.ts", name: "invoice.ts" },
        ],
      },
      { id: "src/index.ts", name: "index.ts" },
    ],
  },
  { id: "package.json", name: "package.json" },
  { id: "README.md", name: "README.md" },
]

const changes: FileTreeNode[] = [
  {
    id: "src/billing/invoice.ts",
    name: "invoice.ts",
    description: "src/billing",
    status: "modified",
  },
  {
    id: "src/billing/credit.ts",
    name: "credit.ts",
    description: "src/billing",
    status: "added",
  },
]

export function SidebarViews() {
  const [path, setPath] = React.useState("src/billing/invoice.ts")
  const openFile = (ids: string[]) => {
    const [id] = ids
    if (id?.includes(".")) setPath(id)
  }

  return (
    <AppShell storage={null} mobileNav="sidebar">
      <Sidebar>
        {/* The tabs hold the whole sidebar: the strip stays in the header and
            each view scrolls in the content below it. */}
        <Tabs
          defaultValue="files"
          render={<aside aria-label="Project" />}
          className="min-h-0 flex-1 gap-0"
        >
          <SidebarHeader>
            <TabsList className="w-full">
              <TabsTrigger value="files" className="flex-1">
                Files
              </TabsTrigger>
              <TabsTrigger value="search" className="flex-1">
                Search
              </TabsTrigger>
              <TabsTrigger value="changes" className="flex-1">
                Changes
              </TabsTrigger>
            </TabsList>
          </SidebarHeader>
          <TabsContent value="files" className="flex min-h-0 flex-col">
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <FileTree
                    aria-label="Project files"
                    nodes={files}
                    selectionMode="single"
                    selectedIds={[path]}
                    onSelectionChange={openFile}
                    defaultExpandedIds={["src", "src/billing"]}
                  />
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
          </TabsContent>
          <TabsContent value="search" className="flex min-h-0 flex-col">
            <SidebarContent>
              <SidebarGroup>
                <SidebarInput
                  type="search"
                  aria-label="Search files"
                  placeholder="Search files"
                />
              </SidebarGroup>
            </SidebarContent>
          </TabsContent>
          <TabsContent value="changes" className="flex min-h-0 flex-col">
            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupContent>
                  <FileTree
                    aria-label="Changed files"
                    nodes={changes}
                    selectionMode="single"
                    selectedIds={[path]}
                    onSelectionChange={openFile}
                  />
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>
            <SidebarFooter>
              <Button>Commit 2 files</Button>
            </SidebarFooter>
          </TabsContent>
        </Tabs>
        <SidebarRail />
      </Sidebar>
      <AppShellMain>
        <AppShellHeader>
          <h1 className="truncate">{path}</h1>
        </AppShellHeader>
        <AppShellContent className="flex items-center justify-center p-6 text-muted-foreground">
          The file opens here.
        </AppShellContent>
      </AppShellMain>
    </AppShell>
  )
}
