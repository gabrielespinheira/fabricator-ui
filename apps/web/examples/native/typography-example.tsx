import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Text } from "@/registry/native/ui/text"

function TypographyExample() {
  return (
    <ExampleWrapper>
      <Example title="Headings">
        <Text
          role="heading"
          aria-level={1}
          className="font-heading text-3xl leading-[38px] font-semibold tracking-[-0.025em]"
        >
          The Joke Tax Chronicles
        </Text>
        <Text
          role="heading"
          aria-level={2}
          className="font-heading text-2xl leading-[30px] font-semibold tracking-[-0.02em]"
        >
          {"The king's plan"}
        </Text>
        <Text
          role="heading"
          aria-level={3}
          className="font-heading text-xl leading-[25px] font-semibold tracking-[-0.015em]"
        >
          A new tax
        </Text>
        <Text
          role="heading"
          aria-level={4}
          className="font-heading text-lg leading-[23px] font-semibold tracking-[-0.01em]"
        >
          Rates by category
        </Text>
        <Text
          role="heading"
          aria-level={5}
          className="font-heading text-base leading-[21px] font-semibold"
        >
          Puns and one-liners
        </Text>
        <Text
          role="heading"
          aria-level={6}
          className="font-heading text-sm leading-[19px] font-semibold"
        >
          Exceptions
        </Text>
      </Example>
      <Example title="Body and lead">
        <Text className="text-[17px] leading-[25px] text-muted-foreground">
          Once upon a time, in a far-off land, there was a very lazy king who
          spent all day lounging on his throne.
        </Text>
        <Text className="text-base leading-[1.65]">
          The king thought long and hard, and finally came up with a brilliant
          plan: he would tax the jokes in the kingdom.
        </Text>
      </Example>
      <Example title="Inline code and small text">
        <Text className="rounded bg-muted px-2 py-1 font-mono">
          @fabricator-ui/icons-react-native
        </Text>
        <Text className="text-(length:--type-helper-size) leading-(--type-helper-leading) text-muted-foreground">
          Every size follows the density of its region.
        </Text>
      </Example>
      <Example title="List">
        <View role="list" className="w-full gap-1">
          {[
            "Accessible components",
            "Shared tokens and variants",
            "Native platform behavior",
          ].map((item) => (
            <View
              key={item}
              role="listitem"
              className="flex-row items-start gap-2"
            >
              <Text
                aria-hidden
                className="text-base leading-[1.65] text-muted-foreground"
              >
                •
              </Text>
              <Text className="shrink text-base leading-[1.65]">{item}</Text>
            </View>
          ))}
        </View>
      </Example>
    </ExampleWrapper>
  )
}
export { TypographyExample }
