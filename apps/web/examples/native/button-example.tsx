import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { ArrowRightIcon, PlusIcon } from "@fabricator-ui/icons-react-native"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"

const VARIANTS = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "link",
] as const

function ButtonExample() {
  return (
    <ExampleWrapper>
      <Example title="Variants" className="flex-row flex-wrap">
        {VARIANTS.map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
      </Example>
      <Example title="Sizes" className="flex-row flex-wrap items-center">
        <Button size="xs">
          <PlusIcon />
          Extra small
        </Button>
        <Button size="sm">
          <PlusIcon />
          Small
        </Button>
        <Button>
          <PlusIcon />
          Default
        </Button>
        <Button size="lg">
          <PlusIcon />
          Large
        </Button>
      </Example>
      <Example title="Icon sizes" className="flex-row flex-wrap items-center">
        <Button size="icon-xs" variant="outline" accessibilityLabel="Add">
          <PlusIcon />
        </Button>
        <Button size="icon-sm" variant="outline" accessibilityLabel="Add">
          <PlusIcon />
        </Button>
        <Button size="icon" variant="outline" accessibilityLabel="Add">
          <PlusIcon />
        </Button>
        <Button size="icon-lg" variant="outline" accessibilityLabel="Add">
          <PlusIcon />
        </Button>
      </Example>
      <Example title="With an icon" className="flex-row flex-wrap">
        <Button>
          <PlusIcon />
          New task
        </Button>
        <Button variant="outline">
          Continue
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </Example>
      <Example title="Loading">
        <LoadingButtons />
      </Example>
      <Example title="Disabled">
        <View className="flex-row gap-(--density-16)">
          <Button disabled>Disabled</Button>
          <Button disabled variant="outline">
            Disabled
          </Button>
        </View>
      </Example>
    </ExampleWrapper>
  )
}

/** Press Save changes: it shows its work, and nothing around it moves. */
function LoadingButtons() {
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    if (!isSaving) return
    const timer = setTimeout(() => setIsSaving(false), 1600)
    return () => clearTimeout(timer)
  }, [isSaving])

  return (
    <View className="gap-(--density-16)">
      <View className="flex-row gap-(--density-8)">
        <Button loading={isSaving} onPress={() => setIsSaving(true)}>
          Save changes
        </Button>
        <Button variant="outline">Cancel</Button>
      </View>
      <View className="flex-row flex-wrap gap-(--density-8)">
        <Button variant="outline" loading>
          Generate
        </Button>
        <Button variant="secondary" loading>
          Download
        </Button>
        <Button variant="destructive" loading>
          Delete
        </Button>
      </View>
    </View>
  )
}

export { ButtonExample }
