"use client"

import * as React from "react"
import { CheckIcon, PlusIcon } from "@fabricator-ui/icons"

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/styles/base-fabricator/ui/avatar"
import { Badge } from "@/styles/base-fabricator/ui/badge"
import { Button } from "@/styles/base-fabricator/ui/button"
import { Calendar } from "@/styles/base-fabricator/ui/calendar"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CardValue,
} from "@/styles/base-fabricator/ui/card"
import { Checkbox } from "@/styles/base-fabricator/ui/checkbox"
import { Delta } from "@/styles/base-fabricator/ui/delta"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Label } from "@/styles/base-fabricator/ui/label"
import { SegmentedMeter } from "@/styles/base-fabricator/ui/segmented-meter"
import { Slider } from "@/styles/base-fabricator/ui/slider"
import { Switch } from "@/styles/base-fabricator/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/styles/base-fabricator/ui/tabs"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/styles/base-fabricator/ui/toggle-group"

// Real components in a small product: every card takes the studio's colour,
// corners, density, motion and theme. Nothing here opens a popup, because a
// popup renders outside the studio and would keep the site's look.

const PLAN_FEATURES = [
  "Unlimited projects",
  "Shared workspaces",
  "Audit log and SSO",
]

function PlanCard() {
  const [billing, setBilling] = React.useState("yearly")
  const price = billing === "yearly" ? "$19" : "$24"

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pro plan</CardTitle>
        <CardDescription>For teams shipping every week</CardDescription>
        <CardAction>
          <Badge variant="secondary">Popular</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-(--density-16)">
        <Tabs
          value={billing}
          onValueChange={(value) => setBilling(String(value))}
        >
          <TabsList aria-label="Billing period" className="w-full">
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="yearly">Yearly</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="flex items-baseline gap-(--density-6)">
          <CardValue className="tabular-nums">{price}</CardValue>
          <span className="text-(length:--density-text-13) text-muted-foreground">
            per seat, per month
          </span>
        </div>
        <ul className="flex flex-col gap-(--density-8)">
          {PLAN_FEATURES.map((feature) => (
            <li
              key={feature}
              className="flex items-center gap-(--density-8) text-(length:--density-text-13)"
            >
              <CheckIcon
                aria-hidden="true"
                className="size-(--density-icon-16) text-primary-text"
              />
              {feature}
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter>
        <Button className="w-full">Upgrade to Pro</Button>
      </CardFooter>
    </Card>
  )
}

const PLAN_SPLIT = [
  { label: "Pro", value: 52 },
  { label: "Team", value: 31 },
  { label: "Starter", value: 17 },
]

function RevenueCard() {
  return (
    <Card>
      <CardHeader>
        <CardDescription>Monthly revenue</CardDescription>
        <div className="flex items-center gap-(--density-8)">
          <CardValue className="tabular-nums">$48,290</CardValue>
          <Delta change={12.4} />
        </div>
      </CardHeader>
      <CardContent>
        <SegmentedMeter
          label="Revenue by plan"
          segments={PLAN_SPLIT}
          max={100}
          formatValue={(value) => `${value}%`}
        />
      </CardContent>
    </Card>
  )
}

const MEMBERS = [
  { name: "Ana Silva", email: "ana@northwind.co", role: "Owner", avatar: "01" },
  {
    name: "Leo Martins",
    email: "leo@northwind.co",
    role: "Admin",
    avatar: "04",
  },
  {
    name: "Maya Chen",
    email: "maya@northwind.co",
    role: "Member",
    avatar: "07",
  },
]

function TeamCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team</CardTitle>
        <CardDescription>3 of 10 seats</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm">
            <PlusIcon data-icon="inline-start" />
            Invite
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-(--density-12)">
        {MEMBERS.map((member) => (
          <div
            key={member.email}
            className="flex items-center gap-(--density-10)"
          >
            <Avatar>
              <AvatarImage src={`/avatars/${member.avatar}.png`} alt="" />
              <AvatarFallback>{member.name.slice(0, 2)}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-(length:--density-text-13) font-medium">
                {member.name}
              </span>
              <span className="truncate text-(length:--density-text-12) text-muted-foreground">
                {member.email}
              </span>
            </div>
            <Badge variant={member.role === "Owner" ? "default" : "outline"}>
              {member.role}
            </Badge>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

// A fixed month, so the server and the browser draw the same days.
const LAUNCH_DAY = new Date(2026, 11, 9)

function CalendarCard() {
  const [date, setDate] = React.useState<Date | undefined>(LAUNCH_DAY)
  return (
    <Card className="items-center">
      <Calendar
        mode="single"
        selected={date}
        onSelect={setDate}
        defaultMonth={LAUNCH_DAY}
        className="bg-transparent p-0"
      />
    </Card>
  )
}

const NOTIFICATIONS = [
  { id: "studio-weekly", label: "Weekly report", isOn: true },
  { id: "studio-mentions", label: "Mentions", isOn: true },
  { id: "studio-updates", label: "Product updates", isOn: false },
]

function NotificationsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notifications</CardTitle>
        <CardDescription>Choose what reaches your inbox</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-(--density-14)">
        {NOTIFICATIONS.map(({ id, label, isOn }) => (
          <div
            key={id}
            className="flex items-center justify-between gap-(--density-8)"
          >
            <Label htmlFor={id}>{label}</Label>
            <Switch id={id} defaultChecked={isOn} />
          </div>
        ))}
        <div className="flex flex-col gap-(--density-8) pt-(--density-4)">
          <div className="flex items-center justify-between text-(length:--density-text-13)">
            <span>Alert volume</span>
            <span className="text-muted-foreground tabular-nums">60%</span>
          </div>
          <Slider defaultValue={[60]} max={100} aria-label="Alert volume" />
        </div>
      </CardContent>
    </Card>
  )
}

function CreateProjectCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>New project</CardTitle>
        <CardDescription>Start from a template or a blank page</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-(--density-14)">
        <div className="flex flex-col gap-(--density-6)">
          <Label htmlFor="studio-project">Name</Label>
          <Input id="studio-project" defaultValue="Spring launch" />
        </div>
        <div className="flex flex-col gap-(--density-6)">
          <span className="text-(length:--density-text-13) font-medium">
            Visibility
          </span>
          <ToggleGroup
            defaultValue={["team"]}
            variant="outline"
            aria-label="Visibility"
            className="w-full"
          >
            <ToggleGroupItem value="private" className="flex-1">
              Private
            </ToggleGroupItem>
            <ToggleGroupItem value="team" className="flex-1">
              Team
            </ToggleGroupItem>
            <ToggleGroupItem value="public" className="flex-1">
              Public
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div className="flex items-center gap-(--density-8)">
          <Checkbox id="studio-template" defaultChecked />
          <Label htmlFor="studio-template">Use the launch template</Label>
        </div>
      </CardContent>
      <CardFooter className="justify-end gap-(--density-8)">
        <Button variant="outline">Cancel</Button>
        <Button>Create</Button>
      </CardFooter>
    </Card>
  )
}

export function StudioCollage() {
  return (
    <div className="grid items-start gap-(--density-16) md:grid-cols-2 xl:grid-cols-3">
      <div className="flex flex-col gap-(--density-16)">
        <PlanCard />
        <NotificationsCard />
      </div>
      <div className="flex flex-col gap-(--density-16)">
        <RevenueCard />
        <CalendarCard />
      </div>
      <div className="flex flex-col gap-(--density-16) md:col-span-2 md:grid md:grid-cols-2 xl:col-span-1 xl:flex">
        <TeamCard />
        <CreateProjectCard />
      </div>
    </div>
  )
}
