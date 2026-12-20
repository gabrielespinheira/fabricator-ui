// The model beside send: its effort first, then every model by provider.
// The providers' marks come from the native brand icons, which Metro gives
// the website's model list in place of the web ones.
import * as React from "react"
import { ZapIcon } from "@fabricator-ui/icons-react-native"

import {
  ASSISTANT_EFFORTS,
  ASSISTANT_PROVIDERS,
  findAssistantModel,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-models"
import {
  ChatInputButton,
  useChatInputState,
} from "@/registry/native/ui/chat-input"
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
  ModelPickerViewTrigger,
  modelPickerContentVariants,
} from "@/registry/native/ui/model-picker"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/native/ui/popover"
import { Text } from "@/registry/native/ui/text"

// Memoised on the selection with a stable onSelect: a press lights only its
// own row, and a new effort never renders the list.
const AssistantModelList = React.memo(function AssistantModelList({
  selectedId,
  onSelect,
}: {
  selectedId: string
  onSelect: (id: string) => void
}) {
  return ASSISTANT_PROVIDERS.map((entry) => (
    <ModelPickerGroup key={entry.id}>
      <ModelPickerGroupLabel>
        <entry.icon color="brand" />
        {entry.label}
      </ModelPickerGroupLabel>
      {entry.models.map((option) => (
        <ModelPickerItem
          key={option.id}
          selected={option.id === selectedId}
          onPress={() => onSelect(option.id)}
        >
          <ModelPickerItemName>{option.label}</ModelPickerItemName>
          <ModelPickerItemMeta>
            <Text accessibilityLabel={`${option.context} context window`}>
              {option.context}
            </Text>
            {option.isFast ? (
              <ZapIcon accessible accessibilityLabel="Fast" />
            ) : null}
          </ModelPickerItemMeta>
        </ModelPickerItem>
      ))}
    </ModelPickerGroup>
  ))
})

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
  // The website's `@max-md/chat-input:hidden`: a narrow composer keeps the
  // provider's mark and the effort.
  const { isNarrow } = useChatInputState()
  const { provider, model } = findAssistantModel(modelId)
  const ProviderIcon = provider.icon
  const effortLabel =
    ASSISTANT_EFFORTS.find((level) => level.value === effort)?.label ??
    "Default"
  const pick = React.useCallback(
    (id: string) => {
      onModelChange(id)
      setView("effort")
    },
    [onModelChange]
  )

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
            accessibilityLabel={`Model: ${model.label}, ${effortLabel} effort`}
          />
        }
      >
        <ProviderIcon color="brand" />
        {isNarrow ? null : (
          <Text className="text-foreground">{model.short}</Text>
        )}
        <ModelPickerEffortMeter levels={ASSISTANT_EFFORTS} value={effort} />
      </PopoverTrigger>
      <PopoverContent
        accessibilityLabel="Model and effort"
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
              <ModelPickerViewTrigger onPress={() => setView("models")}>
                <ProviderIcon color="brand" />
                <Text>{model.label}</Text>
              </ModelPickerViewTrigger>
            </ModelPickerEffort>
          </ModelPicker>
        ) : (
          <ModelPicker className="max-h-80">
            <ModelPickerHeader>
              <ModelPickerBack onPress={() => setView("effort")}>
                Select model
              </ModelPickerBack>
            </ModelPickerHeader>
            <AssistantModelList selectedId={modelId} onSelect={pick} />
          </ModelPicker>
        )}
      </PopoverContent>
    </Popover>
  )
}
