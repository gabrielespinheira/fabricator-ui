"use client"

import {
  Button,
  Group,
  Surface,
  Text,
} from "@/styles/base-fabricator/lib/composite"

export function DeliveryOptions() {
  return (
    <Surface gap={3} align="start">
      <Text variant="label">Send updates by</Text>
      <Surface direction="row" gap={1}>
        <Group selection="multiple" defaultValue={["email"]}>
          <Button variant="outline" itemId="email">
            Email
          </Button>
          <Button variant="outline" itemId="push">
            Push
          </Button>
          <Button variant="outline" itemId="sms" disabled>
            SMS
          </Button>
        </Group>
      </Surface>
      <Text variant="label">Frequency</Text>
      <Surface direction="row" gap={1}>
        <Group selection="single" defaultValue={["daily"]}>
          <Button variant="outline" itemId="daily">
            Daily
          </Button>
          <Button variant="outline" itemId="weekly">
            Weekly
          </Button>
        </Group>
      </Surface>
    </Surface>
  )
}
