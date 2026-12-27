// The billing page's controls, on the native components: the website's
// billing-controls with the same names, so each part reads as its website
// twin. The toasts are the native Sonner's, and what the website downloads
// goes to the share sheet.
import * as React from "react"
import { cn } from "cn"
import { ScrollView, Share, View } from "react-native"

import {
  BILLING_SAMPLES,
  type BillingSample,
  isBillingSample,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-data"
import {
  BILLING_COUNTRIES,
  BILLING_INTERVALS,
  type BillingCountry,
  type BillingExtraRuns,
  type BillingInterval,
  isBillingCountry,
  isBillingExtraRuns,
  isBillingInterval,
} from "@/registry/bases/__base__/blocks/billing-01/lib/billing-model"
import { SheetSurfaceScrollView } from "@/registry/native/lib/sheet-surface"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/registry/native/ui/alert-dialog"
import { useAppShell } from "@/registry/native/ui/app-shell"
import { Button } from "@/registry/native/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/native/ui/dialog"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/registry/native/ui/drawer"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
} from "@/registry/native/ui/dropdown-menu"
import { Field, FieldContent, FieldLabel } from "@/registry/native/ui/field"
import { Input } from "@/registry/native/ui/input"
import { RadioGroup, RadioGroupItem } from "@/registry/native/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/registry/native/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/registry/native/ui/sheet"
import { toast } from "@/registry/native/ui/sonner"
import { Text } from "@/registry/native/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/registry/native/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/registry/native/ui/tooltip"

import { DemoPlaceholder } from "../../../look-loader"

/** A button that can be off, or busy with what it started. */
export function BillingButton({
  isDisabled = false,
  isPending = false,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "disabled"> & {
  isDisabled?: boolean
  isPending?: boolean
}) {
  return (
    <Button disabled={isDisabled} loading={isPending} {...props}>
      {children}
    </Button>
  )
}

/** An icon button named by a tooltip, which a long press shows. */
export function BillingIconButton({
  label,
  onPress,
  children,
}: {
  label: string
  onPress: () => void
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            accessibilityLabel={label}
            onPress={onPress}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

export function BillingIntervalChoice({
  value,
  onValueChange,
}: {
  value: BillingInterval
  onValueChange: (interval: BillingInterval) => void
}) {
  return (
    <ToggleGroup
      accessibilityLabel="Billed"
      size="sm"
      spacing={0}
      className="bg-foreground/5"
      value={[value]}
      onValueChange={([next]) => {
        if (isBillingInterval(next)) onValueChange(next)
      }}
    >
      {BILLING_INTERVALS.map((interval) => (
        // Sized by their labels: a `flex-1` item stretches the group across
        // the row here, where on the website the saving sits beside it.
        <ToggleGroupItem key={interval.value} value={interval.value}>
          <ChoiceLabel>{interval.label}</ChoiceLabel>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** What happens to automations at the limit. */
export function BillingExtraRunsChoice({
  label,
  value,
  isDisabled,
  onValueChange,
}: {
  label: string
  value: BillingExtraRuns
  isDisabled?: boolean
  onValueChange: (extraRuns: BillingExtraRuns) => void
}) {
  return (
    <ToggleGroup
      accessibilityLabel={label}
      disabled={isDisabled}
      size="sm"
      spacing={0}
      className="w-full bg-foreground/5"
      value={[value]}
      onValueChange={([next]) => {
        if (isBillingExtraRuns(next)) onValueChange(next)
      }}
    >
      <ToggleGroupItem className="flex-1" value="continue">
        <ChoiceLabel>Keep running</ChoiceLabel>
      </ToggleGroupItem>
      <ToggleGroupItem className="flex-1" value="pause">
        <ChoiceLabel>Pause</ChoiceLabel>
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

/** Both choices read as options, not as one on and one off. */
function ChoiceLabel({ children }: { children: string }) {
  return <Text className="font-normal text-foreground">{children}</Text>
}

export function BillingSeatsField({
  label,
  hint,
  value,
  min,
  max,
  isDisabled,
  onValueChange,
}: {
  label: string
  hint?: string
  value: number
  min: number
  max?: number
  isDisabled?: boolean
  onValueChange: (seats: number) => void
}) {
  return (
    <Input
      type="number"
      accessibilityLabel={label}
      accessibilityHint={hint}
      value={value}
      min={min}
      max={max}
      disabled={isDisabled}
      decrementLabel="Fewer seats"
      incrementLabel="More seats"
      onValueChange={(next) => onValueChange(next ?? min)}
    />
  )
}

export function BillingCountrySelect({
  label,
  value,
  onValueChange,
}: {
  label: string
  value: BillingCountry
  onValueChange: (country: BillingCountry) => void
}) {
  return (
    <Select
      items={BILLING_COUNTRIES}
      value={value}
      onValueChange={(next) => {
        if (isBillingCountry(next)) onValueChange(next)
      }}
    >
      <SelectTrigger accessibilityLabel={label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          {BILLING_COUNTRIES.map((country) => (
            <SelectItem key={country.value} value={country.value}>
              {country.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  )
}

/** One of a few, each a card that says what it is. */
export function BillingChoiceCards({
  label,
  value,
  options,
  isDisabled = false,
  onValueChange,
  className,
  renderOption = (card) => card,
}: {
  label: string
  value: string
  options: { value: string; label: string; content: React.ReactNode }[]
  isDisabled?: boolean
  onValueChange: (value: string) => void
  className?: string
  /** Wraps each card, to place it on the page's grid. */
  renderOption?: (card: React.ReactNode, value: string) => React.ReactNode
}) {
  return (
    <RadioGroup
      accessibilityLabel={label}
      value={value}
      disabled={isDisabled}
      onValueChange={onValueChange}
      className={className}
    >
      {options.map((option) => (
        <React.Fragment key={option.value}>
          {renderOption(
            <FieldLabel className="flex-1 self-stretch">
              <Field orientation="horizontal" className="flex-1">
                <FieldContent>{option.content}</FieldContent>
                <RadioGroupItem
                  accessibilityLabel={option.label}
                  value={option.value}
                />
              </Field>
            </FieldLabel>,
            option.value
          )}
        </React.Fragment>
      ))}
    </RadioGroup>
  )
}

/** A dialog, and a drawer from the bottom edge on phones. */
export function BillingDialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  className,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  footer: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  const { size } = useAppShell()
  if (size === "phone") {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </DrawerHeader>
          <SheetSurfaceScrollView
            keyboardShouldPersistTaps="handled"
            className="shrink"
            contentContainerClassName="px-(--density-16) py-(--density-8)"
          >
            {children}
          </SheetSurfaceScrollView>
          {/* The task's own button first, under the thumb's reach. */}
          <DrawerFooter className="flex-col-reverse">{footer}</DrawerFooter>
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={className}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          className="shrink"
          contentContainerClassName="pb-(--density-4)"
        >
          {children}
        </ScrollView>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** A task beside the page. */
export function BillingSheet({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  footer: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* The side's own `w-3/4` outranks a bare `w-full` here. */}
      <SheetContent
        side="right"
        className="data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>
        <SheetSurfaceScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          className="flex-1"
          contentContainerClassName="px-(--density-16) py-(--density-4)"
        >
          {children}
        </SheetSurfaceScrollView>
        <SheetFooter className="flex-row justify-end">{footer}</SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

/** A decision that states what it costs or ends, and when. */
export function BillingConfirm({
  open,
  onOpenChange,
  title,
  description,
  cancelLabel,
  actionLabel,
  isDestructive = false,
  onConfirm,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  cancelLabel: string
  actionLabel: string
  isDestructive?: boolean
  onConfirm: () => void
  children?: React.ReactNode
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            variant={isDestructive ? "destructive" : "default"}
            onPress={() => {
              onOpenChange(false)
              onConfirm()
            }}
          >
            {actionLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export type BillingMenuEntry = {
  id: string
  label: string
  icon: React.ComponentType
  isDestructive?: boolean
  onSelect: () => void
}

/** The page's rare actions, then the sample situations. */
export function BillingPageMenu({
  groups,
  sample,
  onSampleChange,
}: {
  groups: BillingMenuEntry[][]
  sample: BillingSample
  onSampleChange: (sample: BillingSample) => void
}) {
  return (
    <>
      {groups.map((entries) => (
        <React.Fragment key={entries.map(({ id }) => id).join()}>
          <DropdownMenuGroup>
            {entries.map(
              ({ id, label, icon: Icon, isDestructive, onSelect }) => (
                <DropdownMenuItem
                  key={id}
                  variant={isDestructive ? "destructive" : "default"}
                  onPress={onSelect}
                >
                  <Icon />
                  {label}
                </DropdownMenuItem>
              )
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
        </React.Fragment>
      ))}
      <DropdownMenuGroup>
        <DropdownMenuLabel>Sample data</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sample}
          onValueChange={(next) => {
            if (isBillingSample(next)) onSampleChange(next)
          }}
        >
          {BILLING_SAMPLES.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick
            >
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuGroup>
    </>
  )
}

/**
 * What a card waits for. The content is laid out from the start and hidden
 * under one block while it loads, so the card is as tall before the data as
 * after it, at every width and text size.
 */
export function BillingLoadable({
  isLoading,
  label,
  className,
  contentClassName,
  children,
}: {
  isLoading: boolean
  /** Names the wait: "invoices" is announced as "Loading invoices". */
  label: string
  className?: string
  contentClassName?: string
  children: React.ReactNode
}) {
  return (
    <View className={className}>
      <View
        aria-hidden={isLoading}
        pointerEvents={isLoading ? "none" : "auto"}
        className={cn(contentClassName, isLoading && "opacity-0")}
      >
        {children}
      </View>
      {isLoading ? (
        <View
          accessible
          role="progressbar"
          aria-busy
          accessibilityLabel={`Loading ${label}`}
          className="absolute inset-0"
        >
          <DemoPlaceholder className="flex-1" />
        </View>
      ) : null}
    </View>
  )
}

/** A frame for the page's notes and choices, a step off the card. */
export function BillingWell({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      className={cn(
        "corner-curve rounded-(--radius-control) bg-hover p-(--density-12)",
        className
      )}
      {...props}
    />
  )
}

/** A short report of what just happened, with Undo when it can be undone. */
export function notifyBilling(message: string, undo?: () => void) {
  toast(message, undo && { action: { label: "Undo", onPress: undo } })
}

/**
 * Where the website downloads a file: the share sheet takes its text, to
 * Files, Mail, Notes or another app.
 */
export function shareBilling({
  title,
  message,
}: {
  title: string
  message: string
}) {
  // Cancelling the sheet is no error, and there's nothing to report.
  Share.share({ title, message }, { subject: title, dialogTitle: title }).catch(
    () => undefined
  )
}
