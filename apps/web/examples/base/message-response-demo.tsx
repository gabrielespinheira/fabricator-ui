import { Message, MessageContent } from "@/styles/base-fabricator/ui/message"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const REPLY = `## Why the totals drift

The cart rounds **each line** and then the total, so cents can disagree with the receipt. Round once, at the end:

- Keep amounts in cents while summing.
- Apply tax to the subtotal, not to each line.
- Format only for display.

| Step | Before | After |
| --- | --- | --- |
| Lines | rounded | exact |
| Tax | per line | on subtotal |
| Total | 41.98 | 41.97 |

\`\`\`ts
const total = round(applyTax(sum(cart.items), cart.region))
\`\`\`

> Receipts already round once, so the cart will now match them.`

export function MessageResponseDemo() {
  return (
    <div className="w-full max-w-xl py-10">
      <Message>
        <MessageContent>
          <MessageResponse>{REPLY}</MessageResponse>
        </MessageContent>
      </Message>
    </div>
  )
}
