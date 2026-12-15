"use client"

import * as React from "react"
import {
  ClaudeIcon,
  GoogleGeminiIcon,
  GrokIcon,
  OpenaiIcon,
} from "@fabricator-ui/icons/brands"
import { ChevronDownIcon, WaypointsIcon, ZapIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ModelPicker,
  ModelPickerBack,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerHeader,
  ModelPickerItem,
  ModelPickerItemMeta,
  ModelPickerItemName,
  ModelPickerRoute,
  ModelPickerRoutes,
  ModelPickerViewTrigger,
  modelPickerContentVariants,
} from "@/styles/base-fabricator/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

type Model = {
  id: string
  label: string
  /** The name in the trigger, where the provider's logo already says whose it is. */
  short: string
  context: string
  fast?: boolean
}
type Provider = {
  id: string
  label: string
  icon: typeof ClaudeIcon
  models: Model[]
}

// Each provider's current models, as their docs list them (November 2026).
const PROVIDERS: Provider[] = [
  {
    id: "anthropic",
    label: "Claude",
    icon: ClaudeIcon,
    models: [
      {
        id: "claude-fable-5-1",
        label: "Claude Fable 5.1",
        short: "Fable 5.1",
        context: "1M",
      },
      {
        id: "claude-opus-5-5",
        label: "Claude Opus 5.5",
        short: "Opus 5.5",
        context: "1M",
      },
      {
        id: "claude-sonnet-5-5",
        label: "Claude Sonnet 5.5",
        short: "Sonnet 5.5",
        context: "1M",
      },
      {
        id: "claude-haiku-5-5",
        label: "Claude Haiku 5.5",
        short: "Haiku 5.5",
        context: "1M",
        fast: true,
      },
    ],
  },
  {
    id: "openai",
    label: "OpenAI",
    icon: OpenaiIcon,
    models: [
      {
        id: "gpt-6-astra",
        label: "GPT-6 Astra",
        short: "GPT-6 Astra",
        context: "1.05M",
      },
      {
        id: "gpt-6.1-sol",
        label: "GPT-6.1 Sol",
        short: "GPT-6.1 Sol",
        context: "1.05M",
      },
      {
        id: "gpt-6.1-terra",
        label: "GPT-6.1 Terra",
        short: "GPT-6.1 Terra",
        context: "1.05M",
      },
      {
        id: "gpt-6-luna",
        label: "GPT-6 Luna",
        short: "GPT-6 Luna",
        context: "1.05M",
        fast: true,
      },
    ],
  },
  {
    id: "google",
    label: "Gemini",
    icon: GoogleGeminiIcon,
    models: [
      {
        id: "gemini-4-argon",
        label: "Gemini 4 Argon",
        short: "Gemini 4 Argon",
        context: "1M",
      },
      {
        id: "gemini-3.8-flash",
        label: "Gemini 3.8 Flash",
        short: "Gemini 3.8 Flash",
        context: "1M",
        fast: true,
      },
    ],
  },
  {
    id: "xai",
    label: "Grok",
    icon: GrokIcon,
    models: [
      { id: "grok-4.7", label: "Grok 4.7", short: "Grok 4.7", context: "500K" },
    ],
  },
]

const EFFORTS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "xhigh", label: "Extra high" },
  { value: "max", label: "Max" },
]

export function ModelPickerDemo() {
  const [modelId, setModelId] = React.useState("claude-opus-5-5")
  const [isAuto, setAuto] = React.useState(false)
  const [effort, setEffort] = React.useState<string | null>("xhigh")
  const [view, setView] = React.useState<"effort" | "models">("effort")
  const [isOpen, setOpen] = React.useState(false)
  const provider = PROVIDERS.find((entry) =>
    entry.models.some((model) => model.id === modelId)
  )
  const model = provider?.models.find((entry) => entry.id === modelId)
  const ProviderIcon = provider?.icon ?? ClaudeIcon
  const pickModel = React.useCallback((id: string) => {
    setModelId(id)
    setAuto(false)
    setView("effort")
  }, [])

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setOpen(open)
        if (open) setView(isAuto ? "models" : "effort")
      }}
    >
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            aria-label={`Model and effort: ${isAuto ? "Auto" : `${model?.label}, ${EFFORTS.find((level) => level.value === effort)?.label ?? "default"} effort`}`}
          />
        }
      >
        {isAuto ? <WaypointsIcon /> : <ProviderIcon color="brand" />}
        {isAuto ? "Auto" : model?.short}
        {!isAuto && <ModelPickerEffortMeter levels={EFFORTS} value={effort} />}
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent
        align="center"
        aria-label="Model and effort"
        className={modelPickerContentVariants({ className: "w-80" })}
      >
        {view === "effort" && !isAuto && model ? (
          <ModelPicker>
            <ModelPickerEffort
              levels={EFFORTS}
              value={effort}
              onValueChange={setEffort}
            >
              <ModelPickerViewTrigger onClick={() => setView("models")}>
                <ProviderIcon color="brand" />
                <span>{model.label}</span>
              </ModelPickerViewTrigger>
            </ModelPickerEffort>
          </ModelPicker>
        ) : (
          <ModelPicker>
            <ModelPickerHeader>
              {isAuto ? (
                "Select model"
              ) : (
                <ModelPickerBack onClick={() => setView("effort")}>
                  Select model
                </ModelPickerBack>
              )}
            </ModelPickerHeader>
            <ModelPickerRoutes>
              <ModelPickerRoute
                selected={isAuto}
                caption="Picks the model and effort for each message"
                onClick={() => {
                  setAuto(true)
                  setOpen(false)
                }}
              >
                <WaypointsIcon />
                Auto
              </ModelPickerRoute>
            </ModelPickerRoutes>
            <ModelList
              selectedId={isAuto ? null : modelId}
              onSelect={pickModel}
            />
          </ModelPicker>
        )}
      </PopoverContent>
    </Popover>
  )
}

// The list renders only when the selection changes: hover and focus are CSS,
// and the effort lives in another view.
const ModelList = React.memo(function ModelList({
  selectedId,
  onSelect,
}: {
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  return PROVIDERS.map((entry) => (
    <ModelPickerGroup key={entry.id}>
      <ModelPickerGroupLabel>
        <entry.icon color="brand" />
        {entry.label}
      </ModelPickerGroupLabel>
      {entry.models.map((option) => (
        <ModelPickerItem
          key={option.id}
          selected={option.id === selectedId}
          onClick={() => onSelect(option.id)}
        >
          <ModelPickerItemName>{option.label}</ModelPickerItemName>
          <ModelPickerItemMeta>
            <span title="Context window">{option.context}</span>
            {option.fast && <ZapIcon role="img" aria-label="Fast" />}
          </ModelPickerItemMeta>
        </ModelPickerItem>
      ))}
    </ModelPickerGroup>
  ))
})
