import * as React from "react"
import { Accordion as BAccordion } from "@base-ui/react/accordion"
import { Button as BButton } from "@base-ui/react/button"
import { Checkbox as BCheckbox } from "@base-ui/react/checkbox"
import { Input as BInput } from "@base-ui/react/input"
import { Menu as BMenu } from "@base-ui/react/menu"
import { Select as BSelect } from "@base-ui/react/select"
import { Switch as BSwitch } from "@base-ui/react/switch"
import { Tabs as BTabs } from "@base-ui/react/tabs"
import { Tooltip as BTooltip } from "@base-ui/react/tooltip"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/registry/bases/__base__/ui/accordion"
import { Avatar, AvatarFallback } from "@/registry/bases/__base__/ui/avatar"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { Button } from "@/registry/bases/__base__/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/registry/bases/__base__/ui/card"
import { Checkbox } from "@/registry/bases/__base__/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/bases/__base__/ui/dropdown-menu"
import { Input } from "@/registry/bases/__base__/ui/input"
import { Label } from "@/registry/bases/__base__/ui/label"
import { Progress } from "@/registry/bases/__base__/ui/progress"
import { ScrollArea } from "@/registry/bases/__base__/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/bases/__base__/ui/select"
import { Skeleton } from "@/registry/bases/__base__/ui/skeleton"
import { Slider } from "@/registry/bases/__base__/ui/slider"
import { Switch } from "@/registry/bases/__base__/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/registry/bases/__base__/ui/tabs"
import { Toggle } from "@/registry/bases/__base__/ui/toggle"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/registry/bases/__base__/ui/tooltip"

import { mountFixture } from "./mount"

// A hundred of each control, as a settings page or a table of rows mounts
// them. The bare Base UI primitives beside them are the floor.
const HUNDRED = Array.from({ length: 100 }, (_, index) => index)
const each = (render: () => React.ReactNode) =>
  function Scene() {
    return (
      <div>
        {HUNDRED.map((index) => (
          <React.Fragment key={index}>{render()}</React.Fragment>
        ))}
      </div>
    )
  }

mountFixture({
  warm: each(() => <button type="button">x</button>),
  "raw button": each(() => <button type="button">x</button>),
  "base button": each(() => <BButton>x</BButton>),
  Button: each(() => <Button>x</Button>),
  Badge: each(() => <Badge>x</Badge>),
  Label: each(() => <Label>x</Label>),
  Skeleton: each(() => <Skeleton />),
  Card: each(() => (
    <Card>
      <CardHeader>
        <CardTitle>x</CardTitle>
      </CardHeader>
      <CardContent>x</CardContent>
    </Card>
  )),
  "base checkbox": each(() => (
    <BCheckbox.Root>
      <BCheckbox.Indicator />
    </BCheckbox.Root>
  )),
  Checkbox: each(() => <Checkbox />),
  "base switch": each(() => (
    <BSwitch.Root>
      <BSwitch.Thumb />
    </BSwitch.Root>
  )),
  Switch: each(() => <Switch />),
  "base input": each(() => <BInput />),
  Input: each(() => <Input />),
  Toggle: each(() => <Toggle>x</Toggle>),
  Avatar: each(() => (
    <Avatar>
      <AvatarFallback>AB</AvatarFallback>
    </Avatar>
  )),
  Progress: each(() => <Progress value={40} />),
  Slider: each(() => <Slider defaultValue={[40]} />),
  Tabs: each(() => (
    <Tabs defaultValue="a">
      <TabsList>
        <TabsTrigger value="a">a</TabsTrigger>
        <TabsTrigger value="b">b</TabsTrigger>
      </TabsList>
    </Tabs>
  )),
  "base tooltip": each(() => (
    <BTooltip.Root>
      <BTooltip.Trigger>x</BTooltip.Trigger>
    </BTooltip.Root>
  )),
  Tooltip: () => (
    <TooltipProvider>
      {HUNDRED.map((index) => (
        <Tooltip key={index}>
          <TooltipTrigger>x</TooltipTrigger>
          <TooltipContent>y</TooltipContent>
        </Tooltip>
      ))}
    </TooltipProvider>
  ),
  "base menu": each(() => (
    <BMenu.Root>
      <BMenu.Trigger>x</BMenu.Trigger>
    </BMenu.Root>
  )),
  DropdownMenu: each(() => (
    <DropdownMenu>
      <DropdownMenuTrigger>x</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>a</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )),
  "base select": each(() => (
    <BSelect.Root>
      <BSelect.Trigger>
        <BSelect.Value />
      </BSelect.Trigger>
    </BSelect.Root>
  )),
  Select: each(() => (
    <Select>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="a">a</SelectItem>
      </SelectContent>
    </Select>
  )),
  "base tabs": each(() => (
    <BTabs.Root defaultValue="a">
      <BTabs.List>
        <BTabs.Tab value="a">a</BTabs.Tab>
        <BTabs.Tab value="b">b</BTabs.Tab>
      </BTabs.List>
    </BTabs.Root>
  )),
  "base accordion": each(() => (
    <BAccordion.Root>
      <BAccordion.Item value="a">
        <BAccordion.Header>
          <BAccordion.Trigger>a</BAccordion.Trigger>
        </BAccordion.Header>
        <BAccordion.Panel hiddenUntilFound>b</BAccordion.Panel>
      </BAccordion.Item>
    </BAccordion.Root>
  )),
  Accordion: each(() => (
    <Accordion>
      <AccordionItem value="a">
        <AccordionTrigger>a</AccordionTrigger>
        <AccordionContent>b</AccordionContent>
      </AccordionItem>
    </Accordion>
  )),
  ScrollArea: each(() => <ScrollArea>x</ScrollArea>),
})
