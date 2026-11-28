import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/styles/base-fabricator/ui/accordion"

export const FAQ = [
  {
    question: "Is Fabricator UI free?",
    answer:
      "Yes. It is open source under the MIT licence. The CLI copies the source of each component into your project, and from then on the code is yours to change.",
  },
  {
    question: "Does it work with my shadcn/ui project?",
    answer:
      "Yes. Components keep every shadcn/ui name, prop, variant and data-slot, and only add to them. Run init in your project and either keep your theme or switch to the Fabricator one.",
  },
  {
    question: "Which frameworks can I use?",
    answer:
      "Next.js, Vite, React Router, TanStack Start, Astro, Laravel and Expo, on React 19 and Tailwind CSS v4, in a single app or a monorepo.",
  },
  {
    question: "Can I build mobile and desktop apps with it?",
    answer:
      "Yes. Most components have a React Native version with the same names and props, and the App Shell runs in Electron and Tauri windows. One create command can set up web, mobile and desktop apps in the same monorepo.",
  },
  {
    question: "Which primitives is it built on?",
    answer:
      "Every web component is written for Base UI, the default, and for Radix and React Aria, with the same API and look in each. Pick one when you set up the project.",
  },
  {
    question: "Is it accessible?",
    answer:
      "Keyboard and screen reader behaviour comes from the primitives, every colour pair meets WCAG 2.2 AA in light and dark, and motion follows the reduced motion setting.",
  },
  {
    question: "Does it work with AI coding tools?",
    answer:
      "Yes. There is an MCP server, an agent skill, a DESIGN.md your agent can follow, llms.txt, and a Markdown version of every docs page.",
  },
]

export function Faq() {
  return (
    <Accordion className="w-full">
      {FAQ.map(({ question, answer }) => (
        <AccordionItem key={question} value={question}>
          <AccordionTrigger className="text-[15px]">
            {question}
          </AccordionTrigger>
          <AccordionContent className="text-[14px] leading-relaxed text-muted-foreground">
            {answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
