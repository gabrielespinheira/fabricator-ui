"use client"

import * as React from "react"
import {
  AtSignIcon,
  HashIcon,
  LinkIcon,
  LockIcon,
  MailIcon,
  PhoneIcon,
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
    tel: { icon: PhoneIcon, label: "Phone", placeholder: "Phone number" },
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
        start={<Icon icon={field.icon} />}
        end={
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
