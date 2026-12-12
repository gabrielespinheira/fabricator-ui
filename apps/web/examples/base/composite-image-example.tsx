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
      <Surface
        level={3}
        shape="pill"
        className="size-20"
        align="center"
        justify="center"
      >
        <Image
          width={80}
          height={80}
          shape="pill"
          alt="Ana Martins"
          src={broken ? "data:image/png;base64,AA==" : "/avatars/01.png"}
          fallback={
            <Text role="img" aria-label="Ana Martins" variant="title">
              AM
            </Text>
          }
        />
      </Surface>
      <Button variant="outline" size="sm" onPress={() => setBroken(!broken)}>
        {broken ? "Retry photo" : "Simulate failure"}
      </Button>
    </Surface>
  )
}
