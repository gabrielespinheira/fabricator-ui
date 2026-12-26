"use client"

import * as React from "react"
import { cn } from "cn"

import {
  AuthLink,
  captionLinkClassName,
} from "@/registry/bases/__base__/blocks/auth-01/components/auth-frame"
import { getPasswordChecks } from "@/registry/bases/__base__/blocks/auth-01/lib/auth-model"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@/registry/bases/__base__/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/registry/bases/__base__/ui/input-group"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

export function AuthPasswordField({
  inputRef,
  label = "Password",
  kind,
  isArrival,
  value,
  error,
  minLength,
  onChange,
}: {
  inputRef: React.Ref<HTMLInputElement>
  label?: string
  /** "current" links to the reset; "new" shows the rules as they are met. */
  kind: "current" | "new"
  /** Takes the focus when its screen opens. */
  isArrival?: boolean
  value: string
  error?: string
  /** The shortest new password, for the rules. */
  minLength?: number
  onChange: (value: string) => void
}) {
  const [isVisible, setVisible] = React.useState(false)
  const [isCapsLockOn, setCapsLockOn] = React.useState(false)
  const isNew = kind === "new"
  const descriptions = [
    isNew && "auth-password-rules",
    error && "auth-password-error",
  ].filter(Boolean)

  return (
    <Field data-invalid={error ? true : undefined}>
      {isNew ? (
        <FieldLabel htmlFor="auth-password">{label}</FieldLabel>
      ) : (
        <div className="flex items-center justify-between gap-(--density-8)">
          <FieldLabel htmlFor="auth-password">{label}</FieldLabel>
          <AuthLink
            view="forgot-password"
            className={`inline-flex min-h-6 items-center text-(length:--density-text-12) text-muted-foreground pointer-coarse:min-h-11 ${captionLinkClassName}`}
          >
            Forgot password?
          </AuthLink>
        </div>
      )}
      <InputGroup>
        <InputGroupInput
          ref={inputRef}
          id="auth-password"
          name="password"
          type={isVisible ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="go"
          value={value}
          data-auth-arrival={isArrival || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={descriptions.join(" ") || undefined}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) =>
            setCapsLockOn(event.getModifierState("CapsLock"))
          }
          onKeyUp={(event) => setCapsLockOn(event.getModifierState("CapsLock"))}
          onBlur={() => setCapsLockOn(false)}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText
            role="status"
            className="text-(length:--type-sm-size) leading-(--type-sm-leading)"
          >
            {isCapsLockOn && "Caps Lock is on"}
          </InputGroupText>
          {/* The overlay gives a thumb the field's full height. */}
          <InputGroupButton
            size="icon-xs"
            className="relative after:absolute after:-inset-(--density-6)"
            aria-label={isVisible ? "Hide password" : "Show password"}
            onClick={() => setVisible((visible) => !visible)}
          >
            {isVisible ? (
              <IconPlaceholder
                lucide="EyeOffIcon"
                tabler="IconEyeOff"
                hugeicons="ViewOffIcon"
                phosphor="EyeSlashIcon"
                remixicon="RiEyeOffLine"
              />
            ) : (
              <IconPlaceholder
                lucide="EyeIcon"
                tabler="IconEye"
                hugeicons="ViewIcon"
                phosphor="EyeIcon"
                remixicon="RiEyeLine"
              />
            )}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {isNew ? (
        <>
          <AuthPasswordRules
            value={value}
            minLength={minLength}
            isRefused={Boolean(error)}
          />
          {/* Seen as the rules above turning red. */}
          <FieldError id="auth-password-error" className="sr-only">
            {error}
          </FieldError>
        </>
      ) : (
        <div className="-mt-(--density-4) min-h-lh text-(length:--type-sm-size) leading-(--type-sm-leading)">
          <FieldError id="auth-password-error">{error}</FieldError>
        </div>
      )}
    </Field>
  )
}

// Always here, so nothing moves when a rule is met or missed.
function AuthPasswordRules({
  value,
  minLength,
  isRefused,
}: {
  value: string
  minLength?: number
  isRefused: boolean
}) {
  return (
    <ul
      id="auth-password-rules"
      aria-label="Password rules"
      className="flex min-h-lh flex-wrap gap-x-(--density-16) gap-y-(--density-4) text-(length:--type-sm-size) leading-(--type-sm-leading)"
    >
      {getPasswordChecks(value, minLength).map((check) => (
        <li
          key={check.id}
          className={cn(
            "flex items-center gap-(--density-6) transition-colors duration-feedback ease-feedback [&_svg]:size-(--density-icon-14) [&_svg]:shrink-0",
            check.isMet
              ? "text-success-text"
              : isRefused
                ? "text-destructive-text"
                : "text-muted-foreground"
          )}
        >
          {check.isMet ? (
            <IconPlaceholder
              lucide="CircleCheckIcon"
              tabler="IconCircleCheck"
              hugeicons="CheckmarkCircle02Icon"
              phosphor="CheckCircleIcon"
              remixicon="RiCheckboxCircleLine"
            />
          ) : isRefused ? (
            <IconPlaceholder
              lucide="CircleAlertIcon"
              tabler="IconAlertCircle"
              hugeicons="AlertCircleIcon"
              phosphor="WarningCircleIcon"
              remixicon="RiErrorWarningLine"
            />
          ) : (
            <IconPlaceholder
              lucide="CircleIcon"
              tabler="IconCircle"
              hugeicons="CircleIcon"
              phosphor="CircleIcon"
              remixicon="RiCheckboxBlankCircleLine"
            />
          )}
          <span>
            {check.label}
            <span className="sr-only">
              {check.isMet ? ", done" : ", not yet"}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
