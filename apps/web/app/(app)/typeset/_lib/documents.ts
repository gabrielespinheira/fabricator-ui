// The long-form examples, in Markdown: an essay and a technical guide, so a
// pairing is seen in headings, running text, lists, quotes, code and tables.

const FENCE = "```"

export const ARTICLE = `# The second read

People read an interface twice. The first time they scan it: a title, a number, the button they came for. The second time they slow down, because something didn't add up, and they read every word.

Most screens are designed for the first read. Sizes are picked so the page looks balanced at a glance, and grey text keeps the quiet parts quiet. Then someone needs the fine print, and it's 12px, light grey, on a tinted card.

## Size is a promise

A heading promises what follows. When every card title is the size of the text under it, nothing is promised, and people read everything to find the one thing they need.

Keep the steps few and far apart:

- **Titles** name the page, once.
- **Section headings** group what follows and say what's in it.
- **Text** carries the content, at a size people read without leaning in.
- **Captions** hold what's useful on the second read: dates, units, sources.

> Hierarchy is what people can skip. If they can't skip anything, there's no hierarchy, only text.

## Grey is not a style

Muted text is for what can be skipped: a form's helper line, a timestamp, the unit after a number. Using it for anything people must read turns contrast into a guess, and dark mode makes the guess harder.

### Numbers line up

Figures in a column should share a width, so 1,204.50 sits over 983.00 and the decimal points align. Use tabular figures in tables and totals, and the font's own in sentences.

## Measure the lines

A line reads best between 50 and 75 characters. Longer lines lose the reader at the return; shorter ones break a sentence into fragments. On a phone the screen sets the measure. On a desktop, the layout has to.

Set the sizes once, in one place, and let every component read them. Then the second read is as easy as the first.
`

export const GUIDE = `# Receive webhooks

Webhooks tell your app when something changes in a workspace: a payment settles, a member joins, an invoice is paid. Each event is a \`POST\` request with a JSON body, signed with your endpoint's secret.

## Create an endpoint

1. Open **Settings → Developers → Webhooks**.
2. Choose **Add endpoint** and enter the URL that receives events.
3. Pick the events to send, then copy the signing secret.

The secret is shown once. Store it as \`WEBHOOK_SECRET\` in your environment.

## Verify the signature

Every request carries a \`Signature\` header: a timestamp and an HMAC of the body. Check it before you trust the payload.

${FENCE}ts
import { createHmac, timingSafeEqual } from "node:crypto"

export function verify(body: string, header: string, secret: string) {
  const [timestamp, signature] = header.split(",")
  const expected = createHmac("sha256", secret)
    .update(\`\${timestamp}.\${body}\`)
    .digest("hex")
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
}
${FENCE}

> Reject requests older than five minutes, even with a valid signature, so a captured request can't be replayed.

## Events

| Event | Sent when | Retries |
| --- | --- | --- |
| \`payment.settled\` | Funds reach the account | 3 |
| \`member.joined\` | Someone accepts an invite | 3 |
| \`invoice.paid\` | An invoice is paid in full | 5 |

## Respond quickly

Return a \`2xx\` within 10 seconds and do the work afterwards. A slower response counts as a failure, and the event is sent again after 1 minute, 10 minutes and 1 hour.
`
