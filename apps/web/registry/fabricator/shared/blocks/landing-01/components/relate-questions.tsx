import {
  RelateHeading,
  RelateSection,
} from "@/registry/bases/__base__/blocks/landing-01/components/relate-section"
import { QUESTIONS } from "@/registry/bases/__base__/blocks/landing-01/lib/relate-data"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/registry/bases/__base__/ui/accordion"

export function RelateQuestions() {
  return (
    <RelateSection id="questions">
      <div className="grid gap-(--density-gap-40) lg:grid-cols-[5fr_7fr] lg:gap-20">
        <RelateHeading id="questions" title="Before you switch">
          Anything else? Ask in the chat. You’ll see how fast it answers.
        </RelateHeading>
        <Accordion defaultValue={["import"]}>
          {QUESTIONS.map(({ id, question, answer }) => (
            <AccordionItem key={id} value={id}>
              <AccordionTrigger>{question}</AccordionTrigger>
              <AccordionContent>{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </RelateSection>
  )
}
