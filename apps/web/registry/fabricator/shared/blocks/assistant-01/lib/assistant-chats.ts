import { type AssistantChat } from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-chat-model"
import {
  createFinishedRun,
  pickReplyScript,
  SAMPLE_FILE,
} from "@/registry/bases/__base__/blocks/assistant-01/lib/assistant-replies"
import {
  createThreadTree,
  type ThreadAttachment,
  type ThreadMessageInit,
} from "@/registry/bases/__base__/lib/thread-model"

// The demo's chat history. Load the person's chats from your database instead.

/** The sample's present: Tuesday, November 24, 2026. Use the real time. */
export const SAMPLE_NOW = new Date("2026-11-24T15:00:00Z")

export const ASSISTANT_USER = {
  name: "Ada Lovelace",
  firstName: "Ada",
  email: "ada@acme.com",
  avatarUrl:
    "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=160&h=160&fit=crop&auto=format&q=80",
}

const HOUR = 60 * 60 * 1000

function hoursAgo(hours: number) {
  return new Date(SAMPLE_NOW.getTime() - hours * HOUR).toISOString()
}

function createExchange(
  id: string,
  question: string,
  attachments: ThreadAttachment[] = [],
  failure?: { error: string; words: number }
): ThreadMessageInit[] {
  const script = pickReplyScript(question, attachments)
  return [
    {
      id: `${id}-user`,
      role: "user",
      text: question,
      attachments,
      status: "sent",
    },
    {
      id: `${id}-reply`,
      role: "assistant",
      run: createFinishedRun(
        script,
        `${id}-reply`,
        SAMPLE_NOW.getTime() - 2 * HOUR,
        failure
      ),
    },
  ]
}

/** The same exchange, with a reply that broke off in its first sentence. */
function createFailedExchange(id: string, question: string) {
  return createExchange(id, question, [], {
    error: "The connection dropped before the reply finished.",
    words: 9,
  })
}

/** A chat's tree from its exchanges, oldest first. */
function createChat(
  chat: Omit<AssistantChat, "tree">,
  messages: ThreadMessageInit[]
): AssistantChat {
  return { ...chat, tree: createThreadTree(messages) }
}

export const ASSISTANT_CHATS: AssistantChat[] = [
  createChat(
    {
      id: "q3-revenue",
      title: "Q3 revenue analysis",
      updatedAt: hoursAgo(0.2),
      isPinned: false,
    },
    [
      ...createExchange(
        "q3-growth",
        "Here's our Q3 revenue export. Which regions grew fastest, and is anything worrying?",
        [SAMPLE_FILE]
      ),
      ...createExchange(
        "q3-market",
        "How does that compare with the market? Look for recent benchmarks."
      ),
    ]
  ),
  createChat(
    {
      id: "churn-summary",
      title: "Q3 churn summary",
      updatedAt: hoursAgo(1.5),
      isPinned: false,
    },
    createFailedExchange("churn", "Summarize this quarter's churn.")
  ),
  createChat(
    {
      id: "launch-email",
      title: "Launch email for weekly reports",
      updatedAt: hoursAgo(3),
      isPinned: false,
    },
    createExchange(
      "launch-email",
      "Write a short launch email for weekly reports."
    )
  ),
  createChat(
    {
      id: "pricing-copy",
      title: "Pricing page copy review",
      updatedAt: hoursAgo(26),
      isPinned: false,
    },
    createExchange("pricing-copy", "Review the copy on our pricing page.")
  ),
  createChat(
    {
      id: "cohort-sql",
      title: "SQL for cohort retention",
      updatedAt: hoursAgo(30),
      isPinned: false,
    },
    createExchange("cohort-sql", "Write SQL for monthly cohort retention.")
  ),
  createChat(
    {
      id: "board-update",
      title: "Board update outline",
      updatedAt: hoursAgo(74),
      isPinned: true,
    },
    createExchange("board-update", "Outline the November board update.")
  ),
  createChat(
    {
      id: "competitors",
      title: "Competitor feature matrix",
      updatedAt: hoursAgo(98),
      isPinned: false,
    },
    createExchange(
      "competitors",
      "Build a feature matrix of our three closest competitors."
    )
  ),
  createChat(
    {
      id: "survey",
      title: "Onboarding survey questions",
      updatedAt: hoursAgo(140),
      isPinned: false,
    },
    createExchange("survey", "Suggest questions for our onboarding survey.")
  ),
]
