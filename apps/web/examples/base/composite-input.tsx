"use client"

import * as React from "react"
import {
  AtSignIcon,
  HashIcon,
  LinkIcon,
  LockIcon,
  MailIcon,
  SearchIcon,
  XIcon,
} from "@fabricator-ui/icons"

import {
  Text,
  Input,
  Icon,
  Button,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeInput({
  type = "text",
  invalid = false,
  disabled = false,
}: {
  type?:
    | "text"
    | "textarea"
    | "email"
    | "search"
    | "password"
    | "number"
    | "url"
    | "tel"
    | "checkbox"
    | "radio"
    | "switch"
  invalid?: boolean
  disabled?: boolean
} = {}) {
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const hint = React.useId()
  const common = {
    disabled,
    invalid,
    "aria-describedby": invalid ? hint : undefined,
  }
  const fields = {
    text: { icon: MailIcon, label: "Message", placeholder: "Write a message" },
    textarea: {
      icon: MailIcon,
      label: "Message",
      placeholder: "Write a message",
    },
    email: {
      icon: AtSignIcon,
      label: "Email",
      placeholder: "name@example.com",
    },
    password: {
      icon: LockIcon,
      label: "Password",
      placeholder: "Enter a password",
    },
    search: {
      icon: SearchIcon,
      label: "Search",
      placeholder: "Search projects",
    },
    number: { icon: HashIcon, label: "Seats", placeholder: "Number of seats" },
    tel: { icon: null, label: "Phone", placeholder: "Phone number" },
    url: {
      icon: LinkIcon,
      label: "Website",
      placeholder: "https://example.com",
    },
  }
  const key = type === "textarea" ? "text" : type
  const value = drafts[key] ?? ""
  const update = (next: string) =>
    setDrafts((previous) => ({ ...previous, [key]: next }))
  function control() {
    if (type === "switch" || type === "checkbox") {
      const label = type === "switch" ? "Email notifications" : "Send me a copy"
      return (
        <label className="flex items-center justify-between gap-3">
          <Text variant="label">{label}</Text>
          <Input key={type} {...common} type={type} label={label} />
        </label>
      )
    }
    if (type === "radio")
      return (
        <Input
          {...common}
          type="radio"
          label="Delivery"
          defaultValue="daily"
          options={[
            { value: "daily", label: "Daily summary" },
            { value: "weekly", label: "Weekly summary" },
          ]}
        />
      )
    const field = fields[type]
    return (
      <Input
        {...common}
        key={key}
        type={type}
        label={field.label}
        placeholder={field.placeholder}
        value={value}
        onValueChange={update}
        min={type === "number" ? 1 : undefined}
        max={type === "number" ? 50 : undefined}
        countryCodes={
          type === "tel"
            ? [
                { label: "Portugal", code: "+351", mask: "### ### ###" },
                { label: "United States", code: "+1", mask: "(###) ###-####" },
                { label: "Brazil", code: "+55", mask: "(##) #####-####" },
                { label: "United Kingdom", code: "+44", mask: "#### ### ###" },
                { label: "France", code: "+33", mask: "# ## ## ## ##" },
              ]
            : undefined
        }
        start={field.icon && <Icon icon={field.icon} />}
        end={
          type !== "number" &&
          type !== "password" &&
          value.length > 0 && (
            <Button
              aria-label="Clear field"
              variant="ghost"
              size="icon-xs"
              disabled={disabled}
              onPress={() => update("")}
            >
              <Icon icon={XIcon} />
            </Button>
          )
        }
      />
    )
  }
  return (
    <div className="grid w-full max-w-72 gap-2">
      {control()}
      {invalid && (
        <Text id={hint} variant="caption" className="text-destructive-text">
          Check this field before continuing.
        </Text>
      )}
    </div>
  )
}
