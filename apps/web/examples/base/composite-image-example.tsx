"use client"

import * as React from "react"

import {
  Button,
  Image,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function PortraitFallback() {
  const [broken, setBroken] = React.useState(false)
  return (
    <Surface gap={3} align="center">
      <Image
        width={80}
        height={80}
        shape="pill"
        alt="Ana Martins"
        src={broken ? "data:image/png;base64,AA==" : "/avatars/01.png"}
        fallback={
          <Text as="span" variant="h3">
            AM
          </Text>
        }
      />
      <Button variant="outline" size="sm" onPress={() => setBroken(!broken)}>
        {broken ? "Retry photo" : "Simulate failure"}
      </Button>
    </Surface>
  )
}
