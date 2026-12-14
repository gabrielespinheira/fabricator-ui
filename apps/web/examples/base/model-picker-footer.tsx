"use client"

import * as React from "react"
import {
  ClaudeIcon,
  GoogleGeminiIcon,
  OpenaiIcon,
} from "@fabricator-ui/icons/brands"
import { ChevronDownIcon } from "lucide-react"

import { Button } from "@/styles/base-fabricator/ui/button"
import {
  ModelPicker,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerFooter,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerItem,
  ModelPickerItemName,
  modelPickerContentVariants,
} from "@/styles/base-fabricator/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/styles/base-fabricator/ui/popover"

const PROVIDERS = [
  {
    id: "anthropic",
    label: "Claude",
    icon: ClaudeIcon,
    models: [
      { id: "claude-opus-5-5", label: "Claude Opus 5.5", short: "Opus 5.5" },
      {
        id: "claude-sonnet-5-5",
        label: "Claude Sonnet 5.5",
        short: "Sonnet 5.5",
      },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", short: "Haiku 5.5" },
    ],
  },
  {
    id: "openai",
    label: "OpenAI",
    icon: OpenaiIcon,
    models: [
      { id: "gpt-6.1-sol", label: "GPT-6.1 Sol", short: "GPT-6.1 Sol" },
      { id: "gpt-6-luna", label: "GPT-6 Luna", short: "GPT-6 Luna" },
    ],
  },
  {
    id: "google",
    label: "Gemini",
    icon: GoogleGeminiIcon,
    models: [
      { id: "gemini-4-argon", label: "Gemini 4 Argon", short: "Gemini 4" },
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

function findModel(id: string) {
  for (const provider of PROVIDERS) {
    const model = provider.models.find((entry) => entry.id === id)
    if (model) return { provider, model }
  }
  return null
}

export function ModelPickerFooterDemo() {
  const [modelId, setModelId] = React.useState("claude-opus-5-5")
  const [effort, setEffort] = React.useState<string | null>("high")
  const [isOpen, setOpen] = React.useState(false)
  const current = findModel(modelId)
  const select = React.useCallback((id: string) => {
    setModelId(id)
    setOpen(false)
  }, [])
  if (!current) return null
  const effortLabel =
    EFFORTS.find((level) => level.value === effort)?.label ?? "Default"

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            aria-label={`Model and effort: ${current.model.label}, ${effortLabel} effort`}
          />
        }
      >
        <current.provider.icon color="brand" />
        {current.model.short}
        <ModelPickerEffortMeter levels={EFFORTS} value={effort} showLabel />
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent
        align="center"
        aria-label="Model and effort"
        className={modelPickerContentVariants({ className: "w-72" })}
      >
        <ModelPicker>
          <ModelList selectedId={modelId} onSelect={select} />
          <ModelPickerFooter>
            <ModelPickerEffort
              levels={EFFORTS}
              value={effort}
              onValueChange={setEffort}
            >
              <span className="text-sm font-medium text-foreground">
                Effort
              </span>
            </ModelPickerEffort>
          </ModelPickerFooter>
        </ModelPicker>
      </PopoverContent>
    </Popover>
  )
}

// Memoised on the selection with a stable onSelect, so a new effort renders
// none of the rows.
const ModelList = React.memo(function ModelList({
  selectedId,
  onSelect,
}: {
  selectedId: string
  onSelect: (id: string) => void
}) {
  return PROVIDERS.map((provider) => (
    <ModelPickerGroup key={provider.id}>
      <ModelPickerGroupLabel>
        <provider.icon color="brand" />
        {provider.label}
      </ModelPickerGroupLabel>
      {provider.models.map((model) => (
        <ModelPickerItem
          key={model.id}
          selected={model.id === selectedId}
          onClick={() => onSelect(model.id)}
        >
          <ModelPickerItemName>{model.label}</ModelPickerItemName>
        </ModelPickerItem>
      ))}
    </ModelPickerGroup>
  ))
})
