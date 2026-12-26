import { MailIcon, SearchIcon } from "lucide-react"

import { Input } from "@/styles/base-fabricator/ui/input"
import { Kbd } from "@/styles/base-fabricator/ui/kbd"
import { Spinner } from "@/styles/base-fabricator/ui/spinner"

export function InputAddons() {
  return (
    <div className="grid w-full max-w-sm gap-(--density-gap-16)">
      <Input
        aria-label="Search"
        placeholder="Search docs"
        startAddon={<SearchIcon />}
        endAddon={<Kbd>⌘K</Kbd>}
      />
      <Input
        aria-label="Website"
        placeholder="fabricator.dev"
        startAddon="https://"
      />
      <Input
        aria-label="Price"
        inputMode="decimal"
        placeholder="0.00"
        startAddon="$"
        endAddon="USD"
      />
      <Input
        aria-label="Email"
        defaultValue="jordan"
        startAddon={<MailIcon />}
        endAddon="@fabricator.dev"
      />
      <Input
        aria-label="Workspace"
        defaultValue="Checking availability"
        readOnly
        endAddon={<Spinner />}
      />
    </div>
  )
}
