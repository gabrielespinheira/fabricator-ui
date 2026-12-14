import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArrowUpIcon,
  BoldIcon,
  BracesIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ItalicIcon,
  LightbulbIcon,
  LinkIcon,
  ListIcon,
  Maximize2Icon,
  MessageCircleIcon,
  MessageCirclePlusIcon,
  MinusIcon,
  PencilIcon,
  PlusIcon,
  Redo2Icon,
  ReplyIcon,
  SmilePlusIcon,
  UnderlineIcon,
  Undo2Icon,
  WandSparklesIcon,
  XIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Text } from "@/registry/native/ui/text"
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarSeparator,
  ToolbarToggleGroup,
  ToolbarToggleItem,
} from "@/registry/native/ui/toolbar"

const MATCHES = 7

function FindToolbar() {
  const [query, setQuery] = React.useState("toolbar")
  const [match, setMatch] = React.useState(2)
  const total = query ? MATCHES : 0
  const hasMatches = total > 0
  return (
    <Toolbar accessibilityLabel="Find in page" className="self-stretch">
      <ToolbarInput
        accessibilityLabel="Find"
        placeholder="Find in page"
        value={query}
        onChangeText={(next) => {
          setQuery(next)
          setMatch(1)
        }}
      />
      <Text className="px-(--density-6) text-muted-foreground tabular-nums">
        {hasMatches ? `${match}/${total}` : "0/0"}
      </Text>
      <ToolbarButton
        size="icon"
        accessibilityLabel="Previous match"
        disabled={!hasMatches}
        onPress={() =>
          setMatch((current) => (current > 1 ? current - 1 : total))
        }
      >
        <ChevronUpIcon />
      </ToolbarButton>
      <ToolbarButton
        size="icon"
        accessibilityLabel="Next match"
        disabled={!hasMatches}
        onPress={() =>
          setMatch((current) => (current < total ? current + 1 : 1))
        }
      >
        <ChevronDownIcon />
      </ToolbarButton>
      <ToolbarButton
        size="icon"
        accessibilityLabel="Clear search"
        onPress={() => setQuery("")}
      >
        <XIcon />
      </ToolbarButton>
    </Toolbar>
  )
}

function ToolbarExample() {
  const [alignment, setAlignment] = React.useState(["left"])
  return (
    <ExampleWrapper>
      <Example title="Icons in groups">
        <Toolbar accessibilityLabel="Formatting">
          <ToolbarGroup>
            <ToolbarButton size="icon" accessibilityLabel="Add comment">
              <MessageCircleIcon />
            </ToolbarButton>
            <ToolbarButton size="icon" accessibilityLabel="Add reaction">
              <SmilePlusIcon />
            </ToolbarButton>
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarToggleGroup multiple defaultValue={["bold"]}>
            <ToolbarToggleItem
              value="bold"
              size="icon"
              accessibilityLabel="Bold"
            >
              <BoldIcon />
            </ToolbarToggleItem>
            <ToolbarToggleItem
              value="italic"
              size="icon"
              accessibilityLabel="Italic"
            >
              <ItalicIcon />
            </ToolbarToggleItem>
            <ToolbarToggleItem
              value="underline"
              size="icon"
              accessibilityLabel="Underline"
            >
              <UnderlineIcon />
            </ToolbarToggleItem>
          </ToolbarToggleGroup>
          <ToolbarSeparator />
          <ToolbarLink
            size="icon"
            accessibilityLabel="Open Fabricator UI"
            href="https://fabricator.sharphaw.com"
          >
            <LinkIcon />
          </ToolbarLink>
        </Toolbar>
      </Example>
      <Example title="Labels">
        <Toolbar accessibilityLabel="Writing assistant">
          <ToolbarButton>
            <WandSparklesIcon />
            Improve
          </ToolbarButton>
          <ToolbarButton>
            <LightbulbIcon />
            Explain
          </ToolbarButton>
        </Toolbar>
        <Toolbar accessibilityLabel="Selection">
          <ToolbarButton>
            <PencilIcon />
            Edit
          </ToolbarButton>
          <ToolbarSeparator />
          <ToolbarButton>
            <MessageCirclePlusIcon />
            Comment
          </ToolbarButton>
        </Toolbar>
      </Example>
      <Example title="Vertical">
        <Toolbar orientation="vertical" accessibilityLabel="Font size">
          <ToolbarButton size="icon" accessibilityLabel="Increase font size">
            <PlusIcon />
          </ToolbarButton>
          <ToolbarSeparator />
          <ToolbarButton size="icon" accessibilityLabel="Decrease font size">
            <MinusIcon />
          </ToolbarButton>
        </Toolbar>
        <Toolbar orientation="vertical" accessibilityLabel="Zoom">
          <ToolbarButton size="icon" accessibilityLabel="Zoom in">
            <ZoomInIcon />
          </ToolbarButton>
          <ToolbarSeparator />
          <ToolbarButton size="icon" accessibilityLabel="Zoom out">
            <ZoomOutIcon />
          </ToolbarButton>
          <ToolbarSeparator />
          <ToolbarButton size="icon" accessibilityLabel="Fit to screen">
            <Maximize2Icon />
          </ToolbarButton>
        </Toolbar>
      </Example>
      <Example title="Single toggle group, controlled">
        <Toolbar accessibilityLabel="Paragraph">
          <ToolbarToggleGroup
            value={alignment}
            onValueChange={(next) => {
              if (next.length > 0) setAlignment(next)
            }}
          >
            <ToolbarToggleItem
              value="left"
              size="icon"
              accessibilityLabel="Align left"
            >
              <AlignLeftIcon />
            </ToolbarToggleItem>
            <ToolbarToggleItem
              value="center"
              size="icon"
              accessibilityLabel="Align center"
            >
              <AlignCenterIcon />
            </ToolbarToggleItem>
            <ToolbarToggleItem
              value="right"
              size="icon"
              accessibilityLabel="Align right"
            >
              <AlignRightIcon />
            </ToolbarToggleItem>
          </ToolbarToggleGroup>
        </Toolbar>
        <Text className="text-muted-foreground">Aligned {alignment[0]}</Text>
      </Example>
      <Example title="Find">
        <FindToolbar />
      </Example>
      <Example title="Ghost and inverted">
        <Toolbar variant="ghost" accessibilityLabel="Launch notes">
          <ToolbarButton size="icon" accessibilityLabel="Edit">
            <PencilIcon />
          </ToolbarButton>
          <ToolbarButton size="icon" accessibilityLabel="Comment">
            <MessageCirclePlusIcon />
          </ToolbarButton>
        </Toolbar>
        <Toolbar
          variant="inverted"
          accessibilityLabel="New comment"
          className="self-stretch"
        >
          <ToolbarInput
            accessibilityLabel="Comment"
            placeholder="Add a comment"
          />
          <ToolbarButton size="icon" accessibilityLabel="Send comment">
            <ArrowUpIcon />
          </ToolbarButton>
        </Toolbar>
        <Toolbar variant="inverted" accessibilityLabel="Thread">
          <ToolbarButton>
            Reply
            <ReplyIcon />
          </ToolbarButton>
        </Toolbar>
      </Example>
      <Example title="Sizes">
        {(["sm", "default", "lg"] as const).map((size) => (
          <Toolbar
            key={size}
            size={size}
            accessibilityLabel={`Formatting, ${size}`}
          >
            <ToolbarToggleGroup multiple>
              <ToolbarToggleItem
                value="bold"
                size="icon"
                accessibilityLabel="Bold"
              >
                <BoldIcon />
              </ToolbarToggleItem>
              <ToolbarToggleItem
                value="italic"
                size="icon"
                accessibilityLabel="Italic"
              >
                <ItalicIcon />
              </ToolbarToggleItem>
            </ToolbarToggleGroup>
            <ToolbarSeparator />
            <ToolbarButton>
              <LinkIcon />
              Link
            </ToolbarButton>
          </Toolbar>
        ))}
      </Example>
      <Example title="Overflow">
        <View className="w-full max-w-64">
          <Toolbar accessibilityLabel="Formatting">
            <ToolbarGroup>
              <ToolbarButton size="icon" accessibilityLabel="Add comment">
                <MessageCircleIcon />
              </ToolbarButton>
              <ToolbarButton size="icon" accessibilityLabel="Add reaction">
                <SmilePlusIcon />
              </ToolbarButton>
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarToggleGroup multiple defaultValue={["bold"]}>
              <ToolbarToggleItem
                value="bold"
                size="icon"
                accessibilityLabel="Bold"
              >
                <BoldIcon />
              </ToolbarToggleItem>
              <ToolbarToggleItem
                value="italic"
                size="icon"
                accessibilityLabel="Italic"
              >
                <ItalicIcon />
              </ToolbarToggleItem>
              <ToolbarToggleItem
                value="code"
                size="icon"
                accessibilityLabel="Code"
              >
                <BracesIcon />
              </ToolbarToggleItem>
            </ToolbarToggleGroup>
            <ToolbarSeparator />
            <ToolbarGroup>
              <ToolbarButton size="icon" accessibilityLabel="Bulleted list">
                <ListIcon />
              </ToolbarButton>
              <ToolbarButton size="icon" accessibilityLabel="Insert link">
                <LinkIcon />
              </ToolbarButton>
            </ToolbarGroup>
          </Toolbar>
        </View>
      </Example>
      <Example title="Disabled">
        <Toolbar accessibilityLabel="Editing">
          <ToolbarButton size="icon" accessibilityLabel="Undo">
            <Undo2Icon />
          </ToolbarButton>
          <ToolbarButton size="icon" accessibilityLabel="Redo" disabled>
            <Redo2Icon />
          </ToolbarButton>
          <ToolbarSeparator />
          <ToolbarToggleGroup multiple defaultValue={["bold"]}>
            <ToolbarToggleItem
              value="bold"
              size="icon"
              accessibilityLabel="Bold"
            >
              <BoldIcon />
            </ToolbarToggleItem>
            <ToolbarToggleItem
              value="underline"
              size="icon"
              accessibilityLabel="Underline"
              disabled
            >
              <UnderlineIcon />
            </ToolbarToggleItem>
          </ToolbarToggleGroup>
        </Toolbar>
      </Example>
    </ExampleWrapper>
  )
}

export { ToolbarExample }
