# Sidebars, right panels and tabs

The three parts that make one product's frame different from another's, as working compositions. The rules behind them: [app-shell.md](../app-shell.md). The frame they sit in (layout, navigation, page frame, a queue): [app-shell.md](app-shell.md) in this folder.

Each one is a live preview with its code in the docs: `/docs/components/sidebar.md`, `/docs/app-shell/panel.md` and `/docs/components/tab-strip.md`. They're checked in Chrome at 390 and 1100px, light and dark. Imports are left out: shell parts come from `ui/app-shell`, the rest from the component's own file.

## Contents

[Threads sidebar](#threads-sidebar) · [Views in the sidebar](#views-in-the-sidebar) · [Inspector](#inspector) · [Review with a way back](#review-with-a-way-back) · [Record from a table](#record-from-a-table) · [Tools in tabs](#tools-in-tabs) · [Agent workbench](#agent-workbench) · [Checks](#checks)

## Threads sidebar

Conversations, runs, tickets: many rows that change on their own. App Nav draws them; the header holds search and create.

```tsx
const groups: AppNavGroup[] = [
  {
    id: "threads",
    label: "Threads",
    items: (threads ?? []).filter(matchesQuery).map((thread) => ({
      id: thread.id,
      label: thread.title,
      description: thread.lastStep, // what it is doing, in a few words
      href: `/t/${thread.id}`,
      status: thread.needsAnswer ? "unread" : undefined,
      badge: thread.age,
      actions: threadActions(thread),
    })),
    loading: threads === undefined,
    limit: 8, // Show more; the open thread always shows
    empty: query ? `No threads match "${query}".` : "Start a thread and it shows up here.",
  },
]

<Sidebar>
  <SidebarHeader>
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton icon={SquarePenIcon} render={<Link href="/new" />}>
          <span>New thread</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
    <search>
      <SidebarInput
        type="search"
        aria-label="Search threads"
        placeholder="Search threads"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
    </search>
  </SidebarHeader>
  <SidebarContent>
    <AppNav
      aria-label="Threads"
      groups={groups}
      pathname={pathname}
      renderLink={renderNavLink}
      renderBadge={(item) =>
        runningIds.has(item.id) ? <Spinner aria-label="Running" /> : item.badge
      }
    />
  </SidebarContent>
  <SidebarRail />
</Sidebar>
```

Group by what people look for: by project when they work in several, by date when they don't. Pinned and running threads first. On phones pass `mobileNav="sidebar"` to `AppShell`: a list has no fixed places for a bar.

## Views in the sidebar

Files, search and changes in one sidebar. `Tabs` wraps the whole sidebar, so the strip stays and each view scrolls by itself.

```tsx
<Sidebar>
  <Tabs
    value={view}
    onValueChange={setView}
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
            />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </TabsContent>
    {/* search: SidebarContent with a SidebarInput and its results */}
    <TabsContent value="changes" className="flex min-h-0 flex-col">
      <SidebarContent>{changes}</SidebarContent>
      <SidebarFooter>
        <Button>Commit 2 files</Button>
      </SidebarFooter>
    </TabsContent>
  </Tabs>
</Sidebar>
```

Three one-word tabs fit 256px. With icons as well, use `TabsList variant="subtle"`, which shows the active label alone.

## Inspector

Facts about what's open. Sections pad themselves, so the content gets no padding.

```tsx
<AppShellPanel id="details" label="Deployment" defaultOpen>
  <AppShellPanelHeader>
    <AppShellPanelTitle />
    <AppShellPanelClose />
  </AppShellPanelHeader>
  <AppShellPanelContent>
    <AppShellPanelSection
      label="Details"
      actions={<Badge variant="secondary">Live</Badge>}
    >
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
        <dt className="text-muted-foreground">Environment</dt>
        <dd className="min-w-0 truncate">Production</dd>
      </dl>
    </AppShellPanelSection>
    <AppShellPanelSection
      label="Domains"
      actions={
        <Button variant="ghost" size="icon-xs" aria-label="Add domain">
          <PlusIcon />
        </Button>
      }
    >
      <DomainList />
    </AppShellPanelSection>
    <AppShellPanelSection label="Activity" collapsible defaultOpen={false}>
      <ActivityList />
    </AppShellPanelSection>
  </AppShellPanelContent>
  <AppShellPanelFooter>
    <Button variant="outline" className="flex-1">
      Roll back
    </Button>
  </AppShellPanelFooter>
</AppShellPanel>
```

Fields people edit go in the same sections: a `Field` per row, or `Properties` for a record. Order the sections by how often they're read, and fold only the long ones at the end.

## Review with a way back

Views as tabs, and one more that opens from a row. The view with a `parent` has no tab: `AppShellPanelBack` and `AppShellPanelTabs` sit side by side and take turns.

```tsx
function ReviewPanel({ files, checks }: ReviewPanelProps) {
  const { reveal } = useShellPanel("review")
  const [path, setPath] = React.useState(files[0]?.path)
  const file = files.find((entry) => entry.path === path)
  return (
    <AppShellPanel
      id="review"
      label="Review"
      defaultOpen
      defaultWidth={420}
      maxWidth={760}
      views={[
        {
          value: "files",
          label: "Files",
          icon: FileDiffIcon,
          badge: files.length,
        },
        { value: "checks", label: "Checks", icon: CircleCheckIcon },
        { value: "file", label: "File", parent: "files" },
      ]}
    >
      <AppShellPanelHeader>
        <AppShellPanelBack>{file?.name}</AppShellPanelBack>
        <AppShellPanelTabs />
        <AppShellPanelExpand />
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelView value="files" className="px-2">
        <FileList
          files={files}
          onOpen={(entry) => {
            setPath(entry.path)
            reveal("file")
          }}
        />
      </AppShellPanelView>
      <AppShellPanelView value="file" className="px-3">
        {file && <FileDiff path={file.path} patch={file.patch} />}
      </AppShellPanelView>
      <AppShellPanelView value="checks" className="px-2">
        <CheckList checks={checks} />
      </AppShellPanelView>
      <AppShellPanelFooter view="files">
        <Button className="flex-1">Approve</Button>
        <Button variant="outline" className="flex-1">
          Request changes
        </Button>
      </AppShellPanelFooter>
    </AppShellPanel>
  )
}
```

The picked file is state above the views. The rows are buttons, so focus moves to the back button when one opens, and to the tab on the way back.

## Record from a table

The row opens the panel, and the panel's own close clears the row.

```tsx
function Customers({ customers }: { customers: Customer[] }) {
  const { setOpen } = useShellPanel("customer")
  const [openId, setOpenId] = useQueryState("customer") // the URL holds it
  const customer = customers.find((entry) => entry.id === openId)
  return (
    <>
      <AppShellMain>
        {/* header, then a table whose name cell is a button: */}
        {/* onClick={() => { setOpenId(entry.id); setOpen(true) }} */}
      </AppShellMain>
      <AppShellPanel
        id="customer"
        label="Customer"
        mobile="swap"
        shortcut={null}
        onOpenChange={(open) => {
          if (!open) setOpenId(null)
        }}
      >
        <AppShellPanelHeader>
          <AppShellPanelTitle>{customer?.name}</AppShellPanelTitle>
          <AppShellPanelClose />
        </AppShellPanelHeader>
        <AppShellPanelContent>
          {customer && <CustomerSections customer={customer} />}
        </AppShellPanelContent>
        <AppShellPanelFooter>
          <Button
            variant="outline"
            className="flex-1"
            render={<Link href={`/customers/${openId}`} />}
          >
            Open customer
          </Button>
        </AppShellPanelFooter>
      </AppShellPanel>
    </>
  )
}
```

No trigger in the header and no shortcut: without a picked row the panel is empty. `onOpenChange` hears the close button, the swipe, the drag past the minimum and a window too narrow to dock, so nothing else clears the row.

## Tools in tabs

What the panel holds is up to the person: a browser, two terminals, a file. A `TabStrip` in the panel's header, one body below it, and a menu on the plus.

```tsx
function ToolPanel() {
  const tabs = useTabStripState({ defaultState, storage, storageKey: "tools" })
  const openTool = (kind: ToolKind) =>
    tabs.open(`${kind}:${crypto.randomUUID()}`)
  return (
    <AppShellPanel id="tools" label="Tools" defaultWidth={420} maxWidth={760}>
      <AppShellPanelHeader>
        <TabStrip
          {...tabs.stripProps}
          onNew={() => openTool("terminal")}
          panelId="tool-content"
          className="flex-1"
        >
          <TabStripList aria-label="Tools">
            {tabs.state.tabs.map((id) => (
              <TabStripTab key={id} value={id} icon={getTool(id).icon}>
                {getTool(id).label}
              </TabStripTab>
            ))}
          </TabStripList>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<TabStripNew aria-label="Open a tool" />}
            />
            <DropdownMenuContent align="start" className="min-w-44">
              <DropdownMenuGroup>
                {TOOLS.map(({ kind, label, icon: Icon }) => (
                  <DropdownMenuItem key={kind} onClick={() => openTool(kind)}>
                    <Icon />
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </TabStrip>
        <AppShellPanelExpand />
        <AppShellPanelClose />
      </AppShellPanelHeader>
      <AppShellPanelContent
        id="tool-content"
        role="tabpanel"
        aria-label={activeTool?.label ?? "Tools"}
      >
        {activeTool ? <Tool id={activeTool.id} /> : <OpenATool />}
      </AppShellPanelContent>
    </AppShellPanel>
  )
}
```

A tab's id says what it is (`terminal:…`), so the strip's state stays a list of strings that can be saved. `onNew` is what <kbd>⌘T</kbd> opens. A tool with a live session (a terminal, a browser) keeps its session outside the panel, because the body remounts when the panel turns into a sheet or a drawer.

## Agent workbench

The three together: threads on one side, tools on the other, sessions as tabs above the conversation.

```tsx
<AppShell storageKey="acme" mobileNav="sidebar">
  <ThreadsSidebar />
  <AppShellMain>
    <AppShellHeader>
      <TabStrip
        {...sessions.stripProps}
        panelId="session"
        className="min-w-0 flex-1"
      >
        <TabStripList aria-label="Sessions">
          {/* a TabStripTab each */}
        </TabStripList>
        <TabStripNew />
      </TabStrip>
      <AppShellPanelTrigger panel="tools" />
    </AppShellHeader>
    <AppShellContent id="session" role="tabpanel" size="sm">
      <Conversation />
    </AppShellContent>
    <Composer />{" "}
    {/* a sibling of the content: it stays while messages scroll */}
  </AppShellMain>
  <ToolPanel />
</AppShell>
```

With tabs in the header the tab is the page's title, so there's no second one. The tab shortcuts go to the tools while focus is in the panel, and to the sessions otherwise. Leave the tabs out when people work in one thread at a time: the sidebar already switches between them.

## Checks

- Every panel at 390 as a drawer or a screen, at 834, and docked at 1440: the header's buttons sit on one line with the page's header, the body scrolls and the footer stays.
- With the keyboard: open a row in a view with a `parent`, and focus is on Back; go back, and it's on the tab.
- Expand, then Tab through: nothing behind the panel takes focus. Close it while expanded: the page is back.
- Close the record's panel each way (button, Escape on a phone, dragging its edge): no row stays selected.
- With a strip in the page and one in the panel, ⌥1 and ⌥2 (⌘1 and ⌘2 on desktop) act on the one you're in.
- In the sidebar: no results, no items, loading, one more than the `limit`, a very long title.
