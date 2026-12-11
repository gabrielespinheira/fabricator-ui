import { CommandIcon } from "@fabricator-ui/icons-react-native"

import { Button } from "@/components/ui/button"
import { Kbd, KbdGroup } from "@/components/ui/kbd"

function KbdExample() {
  return (
    <ExampleWrapper>
      <Example title="Keys" className="flex-row flex-wrap items-center">
        <Kbd>Esc</Kbd>
        <Kbd>K</Kbd>
        <Kbd>
          <CommandIcon />
        </Kbd>
      </Example>
      <Example title="Group">
        <KbdGroup className="self-start">
          <Kbd>
            <CommandIcon />
          </Kbd>
          +<Kbd>B</Kbd>
        </KbdGroup>
      </Example>
      <Example title="In a button">
        <Button variant="outline">
          Accept
          <Kbd>⏎</Kbd>
        </Button>
      </Example>
    </ExampleWrapper>
  )
}

export { KbdExample }
