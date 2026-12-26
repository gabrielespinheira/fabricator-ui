import * as React from "react"

import { alderIcons } from "@/registry/bases/__base__/blocks/landing-02/components/alder-icons"
import {
  AlderHeading,
  AlderSection,
} from "@/registry/bases/__base__/blocks/landing-02/components/alder-section"
import {
  PLAN_ROWS,
  PLANS,
  QUESTIONS,
} from "@/registry/bases/__base__/blocks/landing-02/lib/alder-data"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/registry/bases/__base__/ui/accordion"
import { Button } from "@/registry/bases/__base__/ui/button"

export function AlderPlans() {
  return (
    <AlderSection id="plans">
      <AlderHeading id="plans" title="Three plans, no asterisks">
        Change or cancel in the app, any day of the month. You only pay for the
        days you used.
      </AlderHeading>
      <div
        role="region"
        aria-label="Plans compared"
        tabIndex={0}
        className="relative -mx-5 mt-14 overflow-x-auto pe-5 outline-none focus-visible:ring-1 focus-visible:ring-ring sm:mx-0 sm:pe-0"
      >
        <table className="w-full min-w-[41rem] table-fixed text-start sm:min-w-[44rem]">
          <thead>
            <tr>
              <td className="sticky start-0 z-1 w-[9.500rem] bg-background sm:w-[28%]" />
              {PLANS.map(({ id, name, price }) => (
                <th
                  key={id}
                  scope="col"
                  className="px-5 pt-6 pb-8 text-start align-bottom font-normal data-[plan=plus]:rounded-t-(--radius-card) data-[plan=plus]:bg-(--alder-ink) data-[plan=plus]:text-white"
                  data-plan={id}
                >
                  <span className="block text-[17px] font-medium">{name}</span>
                  <span className="mt-2 block text-[56px] leading-none font-medium tracking-[-0.05em] tabular-nums">
                    {price}
                  </span>
                  <span className="mt-1 block opacity-75">a month</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map(({ label, values }) => (
              <tr key={label}>
                <th
                  scope="row"
                  className="sticky start-0 z-1 h-14 bg-background ps-5 pe-4 text-start font-normal text-muted-foreground sm:ps-0"
                >
                  {label}
                </th>
                {PLANS.map(({ id }) => (
                  <td
                    key={id}
                    data-plan={id}
                    className="h-14 px-5 font-medium data-[plan=plus]:bg-(--alder-ink) data-[plan=plus]:text-white"
                  >
                    <PlanValue value={values[id]} />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td className="sticky start-0 z-1 bg-background" />
              {PLANS.map(({ id, name }) => (
                <td
                  key={id}
                  data-plan={id}
                  className="px-5 pt-5 pb-6 data-[plan=plus]:rounded-b-(--radius-card) data-[plan=plus]:bg-(--alder-ink)"
                >
                  <Button
                    variant={id === "plus" ? "default" : "outline"}
                    nativeButton={false}
                    render={<a href={`#open-${id}`} />}
                    className={
                      id === "plus"
                        ? "w-full bg-(--alder-lime) text-[oklch(0.24_0.05_162)] hover:bg-(--alder-lime)/90 active:bg-(--alder-lime)/80"
                        : "w-full"
                    }
                  >
                    Open<span className="max-sm:sr-only"> {name}</span>
                  </Button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </AlderSection>
  )
}

function PlanValue({ value }: { value: string | boolean }) {
  if (typeof value === "string") return value
  return value ? (
    <span className="[&>svg]:size-5">
      {alderIcons.check}
      <span className="sr-only">Included</span>
    </span>
  ) : (
    <span>
      <span aria-hidden="true" className="opacity-50">
        –
      </span>
      <span className="sr-only">Not included</span>
    </span>
  )
}

export function AlderQuestions() {
  return (
    <AlderSection id="questions" className="sm:pt-12">
      <div className="grid gap-(--density-gap-40) lg:grid-cols-[1fr_1.400fr] lg:gap-20">
        <AlderHeading id="questions" title="Fair questions">
          If yours isn’t here, call us. A person picks up, day or night.
        </AlderHeading>
        <Accordion defaultValue={["safe"]}>
          {QUESTIONS.map(({ id, question, answer }) => (
            <AccordionItem key={id} value={id}>
              <AccordionTrigger>{question}</AccordionTrigger>
              <AccordionContent>{answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </AlderSection>
  )
}
