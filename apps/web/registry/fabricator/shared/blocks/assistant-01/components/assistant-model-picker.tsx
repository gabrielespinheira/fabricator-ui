"use client"

import * as React from "react"

import {
  ASSISTANT_EFFORTS,
  ASSISTANT_PROVIDERS,
  findAssistantModel,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-models"
import { ChatInputButton } from "@/registry/bases/__base__/ui/chat-input"
import {
  ModelPicker,
  ModelPickerBack,
  modelPickerContentVariants,
  ModelPickerEffort,
  ModelPickerEffortMeter,
  ModelPickerGroup,
  ModelPickerGroupLabel,
  ModelPickerHeader,
  ModelPickerItem,
  ModelPickerItemMeta,
  ModelPickerItemName,
  ModelPickerViewTrigger,
} from "@/registry/bases/__base__/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/bases/__base__/ui/popover"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// The model beside send: its effort first, then every model by provider.
// Popovers open from their trigger differently in each base, so this file
// has a copy per base.

export function AssistantModelPicker({
  modelId,
  onModelChange,
  effort,
  onEffortChange,
}: {
  modelId: string
  onModelChange: (modelId: string) => void
  effort: string | null
  onEffortChange: (effort: string) => void
}) {
  const [isOpen, setOpen] = React.useState(false)
  const [view, setView] = React.useState<"effort" | "models">("effort")
  const { provider, model } = findAssistantModel(modelId)
  const ProviderIcon = provider.icon

  return (
    <Popover
      open={isOpen}
      onOpenChange={(open) => {
        setOpen(open)
        if (open) setView("effort")
      }}
    >
      <PopoverTrigger
        render={
          <ChatInputButton
            aria-label={`Model: ${model.label}, ${ASSISTANT_EFFORTS.find((level) => level.value === effort)?.label ?? "Default"} effort`}
          />
        }
      >
        <ProviderIcon color="brand" />
        <span className="text-foreground @max-md/chat-input:hidden">
          {model.short}
        </span>
        <ModelPickerEffortMeter levels={ASSISTANT_EFFORTS} value={effort} />
      </PopoverTrigger>
      <PopoverContent
        aria-label="Model and effort"
        side="top"
        align="end"
        sideOffset={10}
        className={modelPickerContentVariants({
          className: "w-80 bg-surface-5 shadow-surface-5",
        })}
      >
        {view === "effort" ? (
          <ModelPicker>
            <ModelPickerEffort
              levels={ASSISTANT_EFFORTS}
              value={effort}
              onValueChange={onEffortChange}
            >
              <ModelPickerViewTrigger onClick={() => setView("models")}>
                <ProviderIcon color="brand" />
                <span>{model.label}</span>
              </ModelPickerViewTrigger>
            </ModelPickerEffort>
          </ModelPicker>
        ) : (
          <ModelPicker className="max-h-80">
            <ModelPickerHeader>
              <ModelPickerBack onClick={() => setView("effort")}>
                Select model
              </ModelPickerBack>
            </ModelPickerHeader>
            {ASSISTANT_PROVIDERS.map((entry) => (
              <ModelPickerGroup key={entry.id}>
                <ModelPickerGroupLabel>
                  <entry.icon color="brand" />
                  {entry.label}
                </ModelPickerGroupLabel>
                {entry.models.map((option) => (
                  <ModelPickerItem
                    key={option.id}
                    selected={option.id === modelId}
                    onClick={() => {
                      onModelChange(option.id)
                      setView("effort")
                    }}
                  >
                    <ModelPickerItemName>{option.label}</ModelPickerItemName>
                    <ModelPickerItemMeta>
                      <span title="Context window">{option.context}</span>
                      {option.isFast && (
                        <IconPlaceholder
                          lucide="ZapIcon"
                          tabler="IconBolt"
                          hugeicons="FlashIcon"
                          phosphor="LightningIcon"
                          remixicon="RiFlashlightLine"
                          role="img"
                          aria-label="Fast"
                        />
                      )}
                    </ModelPickerItemMeta>
                  </ModelPickerItem>
                ))}
              </ModelPickerGroup>
            ))}
          </ModelPicker>
        )}
      </PopoverContent>
    </Popover>
  )
}
