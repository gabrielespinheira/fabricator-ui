"use client"

import * as React from "react"

import {
  PropertyAdd,
  PropertyList,
  type PropertyDefinition,
  type PropertyFile,
} from "@/styles/base-fabricator/ui/properties"

const people = [
  { value: "maya", label: "Maya Chen", image: "/avatars/01.png" },
  { value: "daniel", label: "Daniel Okafor", image: "/avatars/02.png" },
  { value: "nora", label: "Nora Ahmed" },
]

const initialProperties: PropertyDefinition[] = [
  { id: "key", name: "ID", type: "key", isSystem: true },
  {
    id: "stage",
    name: "Stage",
    type: "status",
    options: [
      { value: "lead", label: "Lead", group: "todo", color: "gray" },
      {
        value: "proposal",
        label: "Proposal",
        group: "inProgress",
        color: "blue",
      },
      {
        value: "negotiation",
        label: "Negotiation",
        icon: "status-review",
        group: "inProgress",
        color: "orange",
      },
      { value: "won", label: "Won", group: "complete", color: "green" },
      {
        value: "lost",
        label: "Lost",
        icon: "status-canceled",
        group: "complete",
        color: "red",
      },
    ],
  },
  { id: "owner", name: "Owner", type: "person", options: people },
  {
    id: "value",
    name: "Deal value",
    type: "money",
    settings: { currency: "EUR", minimum: 0 },
  },
  {
    id: "credit",
    name: "Credit",
    type: "money",
    description: "Owed back from the pilot.",
    settings: { currency: "EUR", negative: "parentheses" },
  },
  {
    id: "weighted",
    name: "Weighted",
    type: "formula",
    description: "Deal value times the stage's odds.",
    settings: { result: "money", currency: "EUR" },
  },
  { id: "seats", name: "Seats", type: "number", settings: { unit: "seats" } },
  {
    id: "products",
    name: "Products",
    type: "multi-select",
    options: [
      { value: "platform", label: "Platform", color: "blue" },
      { value: "analytics", label: "Analytics", color: "purple" },
      { value: "api", label: "API", color: "teal" },
      { value: "support", label: "Premium support", color: "yellow" },
    ],
  },
  {
    id: "region",
    name: "Region",
    type: "select",
    options: [
      { value: "emea", label: "EMEA", color: "indigo" },
      { value: "na", label: "North America", color: "red" },
      { value: "latam", label: "LATAM", color: "green" },
      { value: "apac", label: "APAC", color: "pink" },
    ],
  },
  {
    id: "priority",
    name: "Priority",
    type: "select",
    options: [
      { value: "low", label: "Low", icon: "priority-low" },
      { value: "medium", label: "Medium", icon: "priority-medium" },
      { value: "high", label: "High", icon: "priority-high" },
      {
        value: "urgent",
        label: "Urgent",
        icon: "priority-urgent",
        color: "red",
      },
    ],
  },
  { id: "close", name: "Closes", type: "date" },
  { id: "kickoff", name: "Kickoff", type: "date-time" },
  { id: "callTime", name: "Call at", type: "time" },
  { id: "signed", name: "NDA", type: "checkbox" },
  { id: "autoRenew", name: "Renews", type: "switch" },
  { id: "contact", name: "Contact", type: "email" },
  {
    id: "phone",
    name: "Phone",
    type: "phone",
    settings: { defaultCountry: "PT" },
  },
  { id: "website", name: "Website", type: "url" },
  {
    id: "account",
    name: "Account",
    type: "relation",
    options: [
      { value: "northwind", label: "Northwind Logistics" },
      { value: "northwind-holdings", label: "Northwind Holdings" },
    ],
  },
  { id: "health", name: "Health", type: "rating" },
  { id: "onboarding", name: "Setup", type: "duration" },
  { id: "brand", name: "Brand", type: "color" },
  { id: "office", name: "Office", type: "location" },
  {
    id: "files",
    name: "Files",
    type: "files",
    settings: { maxSize: 50 },
  },
  { id: "checklist", name: "Checklist", type: "progress" },
  { id: "created", name: "Created", type: "created-time" },
  { id: "editedBy", name: "Edited by", type: "edited-by", options: people },
  { id: "notes", name: "Notes", type: "text" },
]

const files: PropertyFile[] = [
  {
    id: "office",
    name: "Lisbon office.jpg",
    type: "image/jpeg",
    url: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200&auto=format&fit=crop&q=80",
  },
  {
    id: "logo",
    name: "Northwind logo.svg",
    type: "image/svg+xml",
    url: "/icon.svg",
  },
  {
    id: "demo",
    name: "Product demo.mp4",
    type: "video/mp4",
    size: 4_800_000,
    url: "/media/sintel-trailer.mp4",
    thumbnail: "/media/sintel-trailer.jpg",
  },
  {
    id: "call",
    name: "Discovery call.m4a",
    type: "audio/mp4",
    size: 1_900_000,
    url: "/media/sintel-trailer.m4a",
  },
  {
    id: "contract",
    name: "Order form.pdf",
    size: 482_000,
    url: "/files/order-form.pdf",
  },
]

/** A real app uploads here and returns the stored address. */
async function storeFiles(picked: File[]): Promise<PropertyFile[]> {
  await new Promise((resolve) => setTimeout(resolve, 900))
  return picked.map((file) => ({
    id: crypto.randomUUID(),
    name: file.name,
    type: file.type,
    size: file.size,
    url: URL.createObjectURL(file),
  }))
}

export function PropertiesExample() {
  const [properties, setProperties] = React.useState(initialProperties)
  const [values, setValues] = React.useState<Record<string, unknown>>({
    key: "DEAL-1042",
    stage: "negotiation",
    owner: "maya",
    value: 48_000,
    credit: -1_200,
    weighted: 33_600,
    seats: 120,
    products: ["platform", "api"],
    region: "emea",
    priority: "high",
    close: "2027-01-15",
    kickoff: "2026-12-18T15:30",
    callTime: "10:00",
    signed: true,
    autoRenew: true,
    contact: "nora.ahmed@northwind-logistics.com",
    phone: "+351912345678",
    website: "https://northwind-logistics.com/procurement",
    account: ["northwind"],
    health: 4,
    onboarding: 360,
    brand: "#0f766e",
    office: "Rua Augusta 24, Lisbon",
    files,
    checklist: { done: 3, total: 5 },
    created: "2026-11-02T09:14",
    editedBy: "daniel",
    notes: "Legal wants a 30-day termination clause before signing.",
  })

  // A new option from what was typed in a picker. Its value only has to be
  // unique in the property; options keep it when they are renamed.
  function createOption(property: PropertyDefinition, label: string) {
    const value = crypto.randomUUID()
    setProperties((list) =>
      list.map((entry) =>
        entry.id === property.id
          ? {
              ...entry,
              options: [
                ...(entry.options ?? []),
                {
                  value,
                  label,
                  color: "cyan",
                  ...(entry.type === "status"
                    ? { group: "todo" as const }
                    : undefined),
                },
              ],
            }
          : entry
      )
    )
    return value
  }

  return (
    <div className="flex w-full max-w-md flex-col">
      <PropertyList
        properties={properties}
        onPropertiesChange={setProperties}
        getValue={(id) => values[id]}
        onValueChange={(id, value) =>
          setValues((previous) => ({ ...previous, [id]: value }))
        }
        onOptionCreate={createOption}
        onFilesAdd={(_, picked) => storeFiles(picked)}
      />
      <PropertyAdd
        onPropertyAdd={(property) =>
          setProperties((list) => [...list, property])
        }
      />
    </div>
  )
}
