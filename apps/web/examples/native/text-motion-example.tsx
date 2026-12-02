import * as React from "react"
import { Example, ExampleWrapper } from "@/examples/native/example"
import { View } from "react-native"

import { Button } from "@/registry/native/ui/button"
import { Text, TextStyle } from "@/registry/native/ui/text"
import {
  TextMotion,
  TextMotionGroup,
  TextMotionRotate,
  type TextMotionBy,
  type TextMotionEffect,
  type TextMotionFrom,
} from "@/registry/native/ui/text-motion"

const EFFECTS: TextMotionEffect[] = [
  "fade",
  "blur",
  "rise",
  "fall",
  "slide",
  "scale",
  "flip",
  "mask",
  "scramble",
  "type",
]

const UNITS: TextMotionBy[] = ["character", "word", "line", "text"]

const ORIGINS: TextMotionFrom[] = ["start", "end", "center", "edges", "random"]

const COMBINATIONS: { effect: TextMotionEffect; label: string }[] = [
  { effect: ["fade", "blur"], label: "fade blur" },
  { effect: ["fade", "blur", "scale"], label: "fade blur scale" },
  { effect: ["fade", "slide", "blur"], label: "fade slide blur" },
  { effect: ["fade", "rise", "slide"], label: "fade rise slide" },
  { effect: ["fade", "flip"], label: "fade flip" },
  { effect: ["fade", "scramble"], label: "fade scramble" },
]

const HEADLINE = "text-xl font-semibold text-foreground"

/** A demo that plays again from the start on Replay. */
function Replayable({
  children,
}: {
  children: (run: number) => React.ReactNode
}) {
  const [run, setRun] = React.useState(0)
  return (
    <View className="w-full gap-(--density-16)">
      {children(run)}
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onPress={() => setRun(run + 1)}
      >
        Replay
      </Button>
    </View>
  )
}

/** A labelled row, as the website's definition lists. */
function Row({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <View className="flex-row items-center gap-(--density-12)">
      <Text className="w-28 font-mono text-xs text-muted-foreground">
        {label}
      </Text>
      <View className="flex-1">{children}</View>
    </View>
  )
}

function TextMotionExample() {
  return (
    <ExampleWrapper>
      <Example title="Demo">
        <Replayable>
          {(run) => (
            <TextMotionGroup key={run} className="gap-(--density-12)">
              <TextMotion
                by="character"
                textClassName="text-3xl font-semibold text-foreground"
              >
                Interfaces that move with intent
              </TextMotion>
              <TextMotion
                effect={["fade", "rise"]}
                textClassName="text-muted-foreground"
              >
                Every effect is a layer. Combine them, and the motion roles time
                the rest.
              </TextMotion>
            </TextMotionGroup>
          )}
        </Replayable>
      </Example>

      <Example title="Effects">
        <Replayable>
          {(run) => (
            <View key={run} className="gap-(--density-12)">
              {EFFECTS.map((effect) => (
                <Row key={String(effect)} label={String(effect)}>
                  <TextMotion
                    effect={effect}
                    by="character"
                    trigger="mount"
                    textClassName={
                      effect === "scramble" ? `${HEADLINE} font-mono` : HEADLINE
                    }
                  >
                    Ship it today
                  </TextMotion>
                </Row>
              ))}
            </View>
          )}
        </Replayable>
      </Example>

      <Example title="Units">
        <Replayable>
          {(run) => (
            <View key={run} className="gap-(--density-16)">
              {UNITS.map((by) => (
                <Row key={by} label={by}>
                  <TextMotion by={by} trigger="mount" textClassName="text-sm">
                    {
                      "Pick a template.\nInvite your team.\nShip the first release."
                    }
                  </TextMotion>
                </Row>
              ))}
            </View>
          )}
        </Replayable>
      </Example>

      <Example title="Order">
        <Replayable>
          {(run) => (
            <View key={run} className="gap-(--density-12)">
              {ORIGINS.map((from) => (
                <Row key={from} label={from}>
                  <TextMotion
                    by="character"
                    from={from}
                    effect={["fade", "mask"]}
                    trigger="mount"
                    textClassName={HEADLINE}
                  >
                    Release notes
                  </TextMotion>
                </Row>
              ))}
            </View>
          )}
        </Replayable>
      </Example>

      <Example title="Loops">
        <View accessibilityLiveRegion="polite">
          <TextMotion
            by="character"
            effect="fade"
            loop="shimmer"
            textClassName="text-sm text-muted-foreground"
          >
            Reading 12 files…
          </TextMotion>
        </View>
        <TextMotion
          by="character"
          effect={["fade", "rise"]}
          loop="wave"
          textClassName="text-2xl font-semibold text-foreground"
        >
          Listening
        </TextMotion>
        <TextMotion
          by="character"
          effect="fade"
          loop={["shimmer", "wave"]}
          textClassName="text-muted-foreground"
        >
          Thinking it over
        </TextMotion>
      </Example>

      <Example title="Rotate">
        <TextMotionGroup className="flex-row flex-wrap items-center gap-(--density-8)">
          <TextStyle className="text-3xl font-semibold text-foreground">
            <TextMotion>Made for</TextMotion>
            <TextMotionRotate
              texts={["designers", "engineers", "founders"]}
              textClassName="text-primary-text"
            />
          </TextStyle>
        </TextMotionGroup>
      </Example>

      <Example title="Scramble">
        <Replayable>
          {(run) => (
            <View key={run} className="gap-(--density-4)">
              <TextMotion
                effect="scramble"
                by="character"
                from="random"
                textClassName="font-mono text-2xl font-medium text-foreground"
              >
                Deploy 4F2A91C
              </TextMotion>
              <TextMotion
                effect={["fade", "scramble"]}
                by="word"
                textClassName="font-mono text-sm text-muted-foreground"
              >
                Live on fabricator.sharphaw.com
              </TextMotion>
            </View>
          )}
        </Replayable>
      </Example>

      <Example title="Sequence">
        <Replayable>
          {(run) => (
            <TextMotionGroup key={run} className="gap-(--density-8)">
              <TextMotion
                by="text"
                effect="fade"
                textClassName="text-sm font-medium text-primary-text"
              >
                Version 0.10
              </TextMotion>
              <TextMotion
                effect={["fade", "mask"]}
                textClassName="text-2xl font-semibold text-foreground"
              >
                Text that plays in order
              </TextMotion>
              <TextMotion
                by="line"
                effect={["fade", "rise"]}
                textClassName="text-sm text-muted-foreground"
              >
                {
                  "Each line waits for the one before it.\nOne trigger starts the whole group."
                }
              </TextMotion>
            </TextMotionGroup>
          )}
        </Replayable>
      </Example>

      <Example title="Type">
        <Replayable>
          {(run) => (
            <View
              key={run}
              className="w-full flex-row flex-wrap rounded-lg bg-muted px-3 py-2"
            >
              <TextStyle className="font-mono text-sm text-foreground">
                <Text className="text-muted-foreground">$ </Text>
                <TextMotion effect="type" className="shrink">
                  npx fabricator-ui@latest add text-motion
                </TextMotion>
              </TextStyle>
            </View>
          )}
        </Replayable>
      </Example>

      <Example title="Combine">
        <Replayable>
          {(run) => (
            <View key={run} className="gap-(--density-12)">
              {COMBINATIONS.map(({ effect, label }) => (
                <Row key={label} label={label}>
                  <TextMotion
                    effect={effect}
                    by="character"
                    trigger="mount"
                    textClassName={HEADLINE}
                  >
                    Build in public
                  </TextMotion>
                </Row>
              ))}
            </View>
          )}
        </Replayable>
      </Example>
    </ExampleWrapper>
  )
}

export { TextMotionExample }
