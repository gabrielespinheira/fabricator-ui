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
  Button,
  Icon,
  Input,
  Surface,
} from "@/styles/base-fabricator/lib/composite"

export function CompositeInput({
  type = "text",
  hideLabel = false,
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
    | "select"
  hideLabel?: boolean
  invalid?: boolean
  disabled?: boolean
} = {}) {
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const common = {
    hideLabel,
    disabled,
    error: invalid ? "Check this field before continuing." : undefined,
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
        <Input
          key={type}
          {...common}
          type={type}
          label={label}
          className={
            type === "switch" && !hideLabel
              ? "w-full flex-row-reverse justify-between"
              : undefined
          }
        />
      )
    }
    if (type === "select")
      return (
        <Input
          {...common}
          type="select"
          label="Delivery"
          placeholder="Choose a summary"
          options={["Daily summary", "Weekly summary", "Monthly summary"]}
        />
      )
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
    <Surface gap={2} className="w-full max-w-72">
      {control()}
    </Surface>
  )
}
