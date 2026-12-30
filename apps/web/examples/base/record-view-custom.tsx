"use client"

import * as React from "react"
import {
  ArchiveIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from "@fabricator-ui/icons"

import { Button } from "@/styles/base-fabricator/ui/button"
import { Input } from "@/styles/base-fabricator/ui/input"
import { Label } from "@/styles/base-fabricator/ui/label"
import {
  type PropertyDefinition,
  PropertyList,
} from "@/styles/base-fabricator/ui/properties"
import {
  RecordView,
  type RecordViewCommands,
  RecordViewMessage,
  type RecordViewMode,
  RecordViewSection,
} from "@/styles/base-fabricator/ui/record-view"
import { Switch } from "@/styles/base-fabricator/ui/switch"

type Applicant = {
  id: string
  name: string
  note: string
  isDeclined?: boolean
  values: Record<string, unknown>
}

const properties: PropertyDefinition[] = [
  {
    id: "stage",
    name: "Stage",
    type: "status",
    options: [
      { value: "new", label: "New", group: "todo", color: "gray" },
      {
        value: "interview",
        label: "Interview",
        group: "inProgress",
        color: "blue",
      },
      { value: "offer", label: "Offer", group: "complete", color: "green" },
    ],
  },
  { id: "role", name: "Role", type: "text" },
  { id: "starts", name: "Can start", type: "date" },
]

const initialApplicants: Applicant[] = [
  {
    id: "nora",
    name: "Nora Ahmed",
    note: "Led the redesign of a booking flow, and measured what it changed.",
    values: {
      stage: "interview",
      role: "Product designer",
      starts: "2027-02-01",
    },
  },
  {
    id: "lucas",
    name: "Lucas Ferreira",
    note: "Four years of support for a payments product. Writes clearly.",
    values: { stage: "new", role: "Support lead" },
  },
  {
    id: "hana",
    name: "Hana Sato",
    note: "Asked for a second call with the team before deciding.",
    values: { stage: "offer", role: "Engineer", starts: "2027-01-18" },
  },
]

export function RecordViewCustom() {
  const [applicants, setApplicants] = React.useState(initialApplicants)
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [mode, setMode] = React.useState<RecordViewMode>("side")
  // Yours can start from `localStorage`, or from the person's own settings.
  const [width, setWidth] = React.useState(520)
  const [isOffline, setIsOffline] = React.useState(false)

  const index = applicants.findIndex(({ id }) => id === openId)
  const applicant = applicants[index]

  const change = (id: string, next: Partial<Applicant>) =>
    setApplicants((list) =>
      list.map((entry) => (entry.id === id ? { ...entry, ...next } : entry))
    )

  /** Stands in for a server. */
  async function rename(id: string, name: string) {
    await new Promise((resolve) => setTimeout(resolve, 900))
    if (isOffline) throw new Error("Offline")
    change(id, { name })
  }

  const commands: RecordViewCommands = {
    "mode-page": false,
    previous: {
      label: "Previous applicant",
      icon: <ChevronUpIcon />,
      shortcut: "k",
      surfaces: ["record-header"],
      canRun: () => index > 0,
      run: () => setOpenId(applicants[index - 1]?.id ?? null),
    },
    next: {
      label: "Next applicant",
      icon: <ChevronDownIcon />,
      shortcut: "j",
      surfaces: ["record-header"],
      canRun: () => index < applicants.length - 1,
      run: () => setOpenId(applicants[index + 1]?.id ?? null),
    },
    decline: {
      label: "Decline",
      icon: <ArchiveIcon />,
      shortcut: "e",
      surfaces: ["record-header"],
      canRun: () => !applicant?.isDeclined,
      run: ({ recordId }) => {
        if (recordId) change(recordId, { isDeclined: true })
      },
    },
  }

  return (
    <div className="flex flex-col items-center gap-(--density-gap-16)">
      <div className="flex flex-wrap justify-center gap-(--density-gap-8)">
        {applicants.map(({ id, name }) => (
          <Button key={id} variant="outline" onClick={() => setOpenId(id)}>
            {name}
          </Button>
        ))}
      </div>
      <Label>
        <Switch checked={isOffline} onCheckedChange={setIsOffline} />
        Go offline, so a new name can’t be saved
      </Label>
      <RecordView
        open={openId !== null}
        onOpenChange={(open) => {
          if (!open) setOpenId(null)
        }}
        mode={mode}
        onModeChange={setMode}
        centerSize="wide"
        width={width}
        onWidthChange={setWidth}
        maxWidth={720}
        commands={commands}
        labels={{
          openIn: "Open applicant in",
          close: "Close applicant",
          titleFailed: "That name wasn’t saved",
        }}
        context={`Applicant ${index + 1} of ${applicants.length}`}
        recordId={applicant?.id}
        title={applicant?.name ?? ""}
        titlePlaceholder="Name this applicant"
        titleMaxLength={60}
        onTitleChange={(name) => applicant && rename(applicant.id, name)}
        state={applicant && !applicant.isDeclined ? "ready" : "missing"}
        missing={
          applicant && (
            <RecordViewMessage title={`${applicant.name} was declined`}>
              <p>They’ll get an email about it tomorrow morning.</p>
              <Button
                variant="outline"
                onClick={() => change(applicant.id, { isDeclined: false })}
              >
                Undo
              </Button>
            </RecordViewMessage>
          )
        }
        aside={
          applicant && (
            <PropertyList
              key={applicant.id}
              properties={properties}
              getValue={(id) => applicant.values[id]}
              onValueChange={(id, value) =>
                change(applicant.id, {
                  values: { ...applicant.values, [id]: value },
                })
              }
            />
          )
        }
        footer={
          <Input aria-label="Comment" placeholder="Write to the hiring team" />
        }
      >
        <RecordViewSection title="First impression">
          <p className="text-muted-foreground">{applicant?.note}</p>
        </RecordViewSection>
      </RecordView>
    </div>
  )
}
