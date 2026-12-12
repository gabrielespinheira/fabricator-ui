"use client"

import * as React from "react"

import { Input, Surface, Text } from "@/styles/base-fabricator/lib/composite"

export function ProjectDetails() {
  const id = React.useId()
  return (
    <Surface gap={2} className="w-full max-w-xs">
      <Text as="h3" variant="title">
        Share a project
      </Text>
      <Text as="p" variant="caption">
        Only invited people can open this project.
      </Text>
      <Text as="label" variant="label" htmlFor={id}>
        Email address
      </Text>
      <Input
        id={id}
        type="email"
        label="Email address"
        placeholder="name@example.com"
        autoComplete="email"
      />
    </Surface>
  )
}
