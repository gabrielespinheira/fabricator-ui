// The onboarding's controls on the native components: the website's names, so
// each step reads as its website twin.
import * as React from "react"
import { View } from "react-native"

import {
  isOnboardingLayout,
  type OnboardingLayout,
  splitEmails,
} from "@/registry/bases/__base__/blocks/onboarding-01/lib/onboarding-model"
import { Field, FieldContent, FieldLabel } from "@/registry/native/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/registry/native/ui/input-group"
import {
  MultiSelect,
  MultiSelectValue,
} from "@/registry/native/ui/multi-select"
import { RadioGroup, RadioGroupItem } from "@/registry/native/ui/radio-group"
import { Slider } from "@/registry/native/ui/slider"
import { toast } from "@/registry/native/ui/sonner"
import { Switch } from "@/registry/native/ui/switch"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"

/** One of a few, each a card that says what it leads to. */
export function OnboardingChoiceCards({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string
  value: string | null
  options: { value: string; label: string; content: React.ReactNode }[]
  onValueChange: (value: string) => void
}) {
  return (
    <RadioGroup
      accessibilityLabel={label}
      value={value ?? ""}
      onValueChange={onValueChange}
      className="gap-(--density-12)"
    >
      {options.map((option) => (
        <FieldLabel key={option.value} className="self-stretch">
          <Field orientation="horizontal">
            <FieldContent>{option.content}</FieldContent>
            <RadioGroupItem
              accessibilityLabel={option.label}
              value={option.value}
            />
          </Field>
        </FieldLabel>
      ))}
    </RadioGroup>
  )
}

/** Several of a few, each switched on by itself. */
export function OnboardingSwitchCard({
  label,
  checked,
  isBusy,
  onCheckedChange,
  children,
}: {
  label: string
  checked: boolean
  isBusy: boolean
  onCheckedChange: (checked: boolean) => void
  children: React.ReactNode
}) {
  return (
    <FieldLabel className="self-stretch">
      <Field orientation="horizontal">
        <FieldContent>{children}</FieldContent>
        <Switch
          accessibilityLabel={label}
          checked={checked}
          disabled={isBusy}
          onCheckedChange={onCheckedChange}
        />
      </Field>
    </FieldLabel>
  )
}

export function OnboardingLayoutChoice({
  label,
  value,
  options,
  onValueChange,
}: {
  label: string
  value: OnboardingLayout
  options: { value: OnboardingLayout; label: string }[]
  onValueChange: (layout: OnboardingLayout) => void
}) {
  return (
    <ToggleGroup
      accessibilityLabel={label}
      size="sm"
      spacing={0}
      className="w-full bg-hover"
      value={[value]}
      onValueChange={([next]) => {
        if (isOnboardingLayout(next)) onValueChange(next)
      }}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="flex-1"
        >
          <Text tone="default" weight="regular">
            {option.label}
          </Text>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function OnboardingSizeSlider({
  label,
  value,
  max,
  valueText,
  onValueChange,
}: {
  label: string
  value: number
  max: number
  valueText: string
  onValueChange: (value: number) => void
}) {
  return (
    <Slider
      accessibilityLabel={`${label}: ${valueText}`}
      value={[value]}
      max={max}
      step={1}
      showSteps
      onValueChange={(next) => {
        const [first] = typeof next === "number" ? [next] : next
        if (first !== undefined) onValueChange(first)
      }}
    />
  )
}

export function OnboardingColorPalette({
  label,
  value,
  colors,
  onValueChange,
}: {
  label: string
  value: string
  colors: { value: string; label: string }[]
  onValueChange: (color: string) => void
}) {
  return (
    <ToggleGroup
      spacing={1}
      accessibilityLabel={label}
      value={[value]}
      onValueChange={([next]) => {
        if (next) onValueChange(next)
      }}
    >
      {colors.map(({ value: color, label: name }) => (
        <ToggleGroupItem
          key={color}
          value={color}
          accessibilityLabel={name}
          className="w-(--density-36) px-0"
        >
          <View
            className="size-(--density-20) rounded-full"
            style={{ backgroundColor: color }}
          />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** A separator after an address, or a pasted list, is ready to add. */
function isEntered(text: string) {
  return text.trim() !== "" && (/[\s,;]$/.test(text) || isList(text))
}

function isList(text: string) {
  return splitEmails(text).length > 1
}

/**
 * Addresses as chips, removed from their own button, over a field that adds
 * what is typed one at a time or pasted as a list. The website types among the
 * chips; a touch keyboard has no Tab or comma key to add with, so here the
 * field has an Add button.
 */
export function OnboardingEmailsField({
  label,
  hint,
  values,
  draft,
  isInvalid,
  onValuesChange,
  onDraftChange,
  onAdd,
}: {
  label: string
  hint: string
  values: string[]
  draft: string
  isInvalid: (email: string) => boolean
  onValuesChange: (emails: string[]) => void
  onDraftChange: (draft: string) => void
  onAdd: (text: string) => void
}) {
  return (
    <MultiSelect<string>
      items={values}
      open={false}
      value={values}
      onValueChange={onValuesChange}
    >
      <View className="gap-(--density-8)">
        {values.length > 0 ? (
          <MultiSelectValue<string> accessibilityLabel={label}>
            {(email) =>
              isInvalid(email) ? (
                <Text variant="sm" tone="destructive" weight="medium">
                  {email}
                </Text>
              ) : (
                email
              )
            }
          </MultiSelectValue>
        ) : null}
        <InputGroup>
          <InputGroupInput
            type="email"
            accessibilityLabel={label}
            accessibilityHint={hint}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="done"
            submitBehavior="submit"
            placeholder="Paste or type emails"
            value={draft}
            onChangeText={(text) => {
              if (isEntered(text)) onAdd(text)
              else onDraftChange(text)
            }}
            onSubmitEditing={() => onAdd(draft)}
            onBlur={() => onAdd(draft)}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              disabled={draft.trim() === ""}
              onPress={() => onAdd(draft)}
            >
              Add
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </View>
    </MultiSelect>
  )
}

/** A short report of what just happened. */
export function notifyOnboarding(title: string, description: string) {
  toast(title, { description })
}
