import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { Appearance, Modal, View } from "react-native"
import { Uniwind, useUniwind } from "uniwind"

import {
  THEME_TOGGLE_STARTS,
  THEME_TOGGLE_TRANSITIONS,
} from "@/registry/fabricator/shared/lib/theme-toggle-model"
import { Button } from "@/registry/native/ui/button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/registry/native/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/registry/native/ui/dropdown-menu"
import { FabricatorScope } from "@/registry/native/ui/fabricator-root"
import { Text } from "@/registry/native/ui/text"
import { ThemeToggle } from "@/registry/native/ui/theme-toggle"

function ThemeToggleExample() {
  const { theme } = useUniwind()
  const setTheme = (next: "light" | "dark") => {
    Appearance.setColorScheme(next)
    Uniwind.setTheme(next)
  }
  const [isOpen, setIsOpen] = React.useState(false)
  const resolvedTheme = theme === "dark" ? "dark" : "light"
  return (
    <ExampleWrapper fit>
      <Example title="Transitions">
        <View className="flex-row flex-wrap gap-6">
          {THEME_TOGGLE_TRANSITIONS.map((transition) => (
            <View key={transition} className="items-center gap-3">
              <ThemeToggle
                theme={resolvedTheme}
                onThemeChange={setTheme}
                accessibilityLabel={`Toggle theme: ${transition}`}
                transition={transition}
                buttonVariant="outline"
              />
              <Text className="text-muted-foreground">{transition}</Text>
            </View>
          ))}
        </View>
      </Example>
      <Example title="Blur">
        <View className="flex-row flex-wrap gap-6">
          {(["circle", "wipe", "blinds", "fade"] as const).map((transition) => (
            <View key={transition} className="items-center gap-3">
              <ThemeToggle
                theme={resolvedTheme}
                onThemeChange={setTheme}
                accessibilityLabel={`Toggle theme: blurred ${transition}`}
                transition={transition}
                blur
                buttonVariant="outline"
              />
              <Text className="text-muted-foreground">{transition}</Text>
            </View>
          ))}
        </View>
      </Example>
      <Example title="Origins">
        <View className="flex-row flex-wrap gap-6">
          {THEME_TOGGLE_STARTS.map((start) => (
            <View key={start} className="items-center gap-3">
              <ThemeToggle
                theme={resolvedTheme}
                onThemeChange={setTheme}
                transition="circle"
                accessibilityLabel={`Toggle theme from ${start}`}
                start={start}
              />
              <Text className="text-muted-foreground">{start}</Text>
            </View>
          ))}
        </View>
      </Example>
      <Example title="Button variants">
        <View className="flex-row flex-wrap gap-4">
          {(
            [
              "default",
              "outline",
              "secondary",
              "ghost",
              "destructive",
              "link",
            ] as const
          ).map((buttonVariant) => (
            <ThemeToggle
              key={buttonVariant}
              theme={resolvedTheme}
              onThemeChange={setTheme}
              accessibilityLabel={`Toggle theme: ${buttonVariant} button`}
              buttonVariant={buttonVariant}
            />
          ))}
        </View>
      </Example>
      <Example title="Sizes and disabled">
        <View className="flex-row flex-wrap items-center gap-4">
          {(["icon-xs", "icon-sm", "icon", "icon-lg"] as const).map((size) => (
            <ThemeToggle
              key={size}
              theme={resolvedTheme}
              onThemeChange={setTheme}
              accessibilityLabel={`Toggle theme: ${size} size`}
              size={size}
              buttonVariant="outline"
            />
          ))}
          <ThemeToggle
            theme={resolvedTheme}
            onThemeChange={setTheme}
            accessibilityLabel="Theme switching disabled"
            disabled
          />
        </View>
      </Example>
      <Example title="One part with a theme of its own">
        <FabricatorScope theme={{ primary: "#c2410c", radius: "xlarge" }}>
          <InvoiceCard />
        </FabricatorScope>
        <FabricatorScope theme={{ primary: "#15803d" }} colorScheme="dark">
          <InvoiceCard />
        </FabricatorScope>
      </Example>
      <Example title="A native modal screen">
        <Button variant="outline" onPress={() => setIsOpen(true)}>
          Open the invoice
        </Button>
        <Modal
          visible={isOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setIsOpen(false)}
        >
          {/* The screen covers the app, so its popups draw inside it. */}
          <FabricatorScope
            theme={{ primary: "#6d28d9" }}
            container="self"
            className="gap-4 bg-background p-6"
          >
            <InvoiceCard />
            <Button variant="outline" onPress={() => setIsOpen(false)}>
              Close
            </Button>
          </FabricatorScope>
        </Modal>
      </Example>
    </ExampleWrapper>
  )
}

/** Its menu opens in the theme around it. */
function InvoiceCard() {
  return (
    <Card className="self-stretch">
      <CardHeader>
        <CardTitle>$1,240.00</CardTitle>
        <CardDescription>Invoice 1042, due 14 February</CardDescription>
      </CardHeader>
      <CardFooter className="gap-2">
        <Button>Pay invoice</Button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>
            More
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Download PDF</DropdownMenuItem>
            <DropdownMenuItem>Ask a question</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardFooter>
    </Card>
  )
}

export { ThemeToggleExample }
