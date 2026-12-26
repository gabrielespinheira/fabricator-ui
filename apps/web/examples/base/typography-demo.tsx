import { Text } from "@/styles/base-fabricator/ui/text"

// Long-form reading at the shared scale: lg paragraphs on a 65-character
// measure, headings spaced by the level they open.
const PARAGRAPH = "max-w-[65ch] wrap-anywhere not-first:mt-3"
const CELL = "border-t px-4 py-2.5 text-start"

export function TypographyDemo() {
  return (
    <article className="max-w-[65ch] text-foreground">
      <Text variant="h1" className="wrap-anywhere">
        Taxing Laughter: The Joke Tax Chronicles
      </Text>
      <Text variant="lg" className="mt-3">
        Once upon a time, in a far-off land, there was a very lazy king who
        spent all day lounging on his throne. One day, his advisors came to him
        with a problem: the kingdom was running out of money.
      </Text>
      <Text variant="h2" className="mt-10 wrap-anywhere">
        The King&apos;s Plan
      </Text>
      <Text variant="lg" className={`mt-3 ${PARAGRAPH}`}>
        The king thought long and hard, and finally came up with{" "}
        <a
          href="#"
          className="font-medium text-primary-text underline underline-offset-4"
        >
          a brilliant plan
        </a>
        : he would tax the jokes in the kingdom.
      </Text>
      <blockquote className="my-5 border-s-2 ps-[1em] type-lg text-pretty italic">
        &quot;After all,&quot; he said, &quot;everyone enjoys a good joke, so
        it&apos;s only fair that they should pay for the privilege.&quot;
      </blockquote>
      <Text variant="h3" className="mt-8 wrap-anywhere">
        The Joke Tax
      </Text>
      <Text variant="lg" className={`mt-3 ${PARAGRAPH}`}>
        The king&apos;s subjects were not amused. They grumbled and complained,
        but the king was firm:
      </Text>
      <ul className="my-3 list-outside list-disc space-y-(--density-gap-4) ps-[1.5em] type-lg text-pretty marker:text-muted-foreground">
        <li>
          1st level of puns: <span className="tabular-nums">5</span> gold coins
        </li>
        <li>
          2nd level of jokes: <span className="tabular-nums">10</span> gold
          coins
        </li>
        <li>
          3rd level of one-liners: <span className="tabular-nums">20</span> gold
          coins
        </li>
      </ul>
      <Text variant="lg" className={PARAGRAPH}>
        As a result, people stopped telling jokes, and the kingdom fell into a
        gloom. But there was one person who refused to let the king&apos;s
        foolishness get him down: a court jester named Jokester.
      </Text>
      <Text variant="h3" className="mt-8 wrap-anywhere">
        The People&apos;s Rebellion
      </Text>
      <Text variant="lg" className={`mt-3 ${PARAGRAPH}`}>
        The people of the kingdom, feeling uplifted by the laughter, started to
        tell jokes and puns again, and soon the entire kingdom was in on the
        joke.
      </Text>
      <div className="my-5 w-full overflow-x-auto rounded-lg border">
        <table className="w-full type-base">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-2.5 text-start font-medium">
                King&apos;s Treasury
              </th>
              <th className="px-4 py-2.5 text-start font-medium">
                People&apos;s happiness
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className={CELL}>Empty</td>
              <td className={CELL}>Overflowing</td>
            </tr>
            <tr>
              <td className={CELL}>Modest</td>
              <td className={CELL}>Satisfied</td>
            </tr>
            <tr>
              <td className={CELL}>Full</td>
              <td className={CELL}>Ecstatic</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Text variant="lg" className={PARAGRAPH}>
        The king, seeing how much happier his subjects were, realized the error
        of his ways and repealed the joke tax. Jokester was declared a hero, and
        the kingdom lived happily ever after.
      </Text>
    </article>
  )
}
