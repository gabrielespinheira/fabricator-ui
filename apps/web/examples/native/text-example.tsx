import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Text, TextStyle } from "@/registry/native/ui/text"

function TextExample() {
  return (
    <ExampleWrapper>
      <Example title="Headings">
        <Text variant="h1">Q4 planning</Text>
        <Text variant="h2">Revenue by region</Text>
        <Text variant="h3">Invite members</Text>
        <Text variant="h4">Workspace</Text>
        <Text variant="h5">Lucas Ferreira</Text>
        <Text variant="h6">Recent activity</Text>
      </Example>
      <Example title="Text sizes">
        <Text variant="lg" tone="muted">
          Everything your team shipped this quarter, in one place.
        </Text>
        <Text variant="base">
          Editors can create, share and archive projects.
        </Text>
        <Text variant="sm" tone="muted">
          On invitations, invoices and the sign-in page.
        </Text>
        <Text variant="xs" tone="muted">
          Updated 2 min ago
        </Text>
      </Example>
      <Example title="Tones">
        <Text>Default text for what people read and act on.</Text>
        <Text tone="muted">Muted text for descriptions and metadata.</Text>
        <Text tone="info">Syncing 3 files</Text>
        <Text tone="success">Payment received</Text>
        <Text tone="warning">Your trial ends in 3 days</Text>
        <Text tone="destructive">The card was declined</Text>
      </Example>
      <Example title="Inherit">
        <TextStyle className="text-info-text">
          <Text tone="inherit">View the full changelog</Text>
        </TextStyle>
      </Example>
      <Example title="Numbers and weight">
        <View className="gap-1">
          <Text variant="sm" tone="muted">
            Cash balance
          </Text>
          <Text variant="h1" tabular>
            $1,284,310
          </Text>
        </View>
        <Text weight="regular">Regular for running text</Text>
        <Text weight="medium">Medium for labels</Text>
        <Text weight="semibold">Semibold for emphasis</Text>
        <Text weight="bold">Bold for the rare strong word</Text>
      </Example>
      <Example title="Lines">
        <Text lines={2}>
          Good call. I set it to 40% of new revenue next week, which keeps the
          launch budget intact and leaves room for the conference in March.
        </Text>
      </Example>
    </ExampleWrapper>
  )
}

export { TextExample }
